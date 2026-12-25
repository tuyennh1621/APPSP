import mongoose, { Types, type PipelineStage } from "mongoose";
import type {
  CourtDto,
  CreateVenueInput,
  PricingRuleDto,
  PricingRuleInput,
  SportDto,
  UpdateVenueInput,
  VenueDetail,
  VenueListQuery,
  VenueStatus,
  VenueSummary,
} from "@booking-sport/shared";
import type { AuthUser } from "../../middleware/auth";
import { HttpError, NotFoundError } from "../../utils/errors";
import { notify } from "../notifications/notification.service";
import { UserModel } from "../users/user.model";
import { CourtModel } from "./court.model";
import { PricingRuleModel } from "./pricingRule.model";
import { SportModel } from "./sport.model";
import { VenueModel } from "./venue.model";

const oid = (id: string) => new Types.ObjectId(id);
const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// ---------- Quyền ----------

/** Chủ sân của venue hoặc admin mới được sửa. Trả về venue nếu được phép. */
export async function assertCanManageVenue(venueId: string, user: AuthUser) {
  const venue = await VenueModel.findById(venueId);
  if (!venue) throw new NotFoundError("Không tìm thấy sân");
  if (user.role !== "admin" && String(venue.ownerId) !== user.id) {
    throw new HttpError(403, "Bạn không quản lý sân này");
  }
  return venue;
}

export async function assertCanManageCourt(courtId: string, user: AuthUser) {
  const court = await CourtModel.findById(courtId);
  if (!court) throw new NotFoundError("Không tìm thấy sân con");
  await assertCanManageVenue(String(court.venueId), user);
  return court;
}

// ---------- Sports ----------

export async function listSports(): Promise<SportDto[]> {
  const sports = await SportModel.find().sort({ name: 1 }).lean();
  return sports.map((s) => ({ id: String(s._id), name: s.name, icon: s.icon ?? undefined }));
}

async function sportMap(ids: Types.ObjectId[]) {
  const sports = await SportModel.find({ _id: { $in: ids } }).lean();
  return new Map<string, SportDto>(
    sports.map((s) => [String(s._id), { id: String(s._id), name: s.name, icon: s.icon ?? undefined }])
  );
}

// ---------- Venues ----------

type VenueDoc = {
  _id: Types.ObjectId;
  ownerId: Types.ObjectId;
  name: string;
  address: string;
  description?: string | null;
  phone?: string | null;
  location: { coordinates: number[] };
  sportIds: Types.ObjectId[];
  images: string[];
  openTime: string;
  closeTime: string;
  ratingAvg: number;
  ratingCount: number;
  status: string;
  distanceM?: number;
};

/** Gắn thêm số sân con và giá thấp nhất cho một nhóm venue. */
async function courtStats(venueIds: Types.ObjectId[]) {
  const courts = await CourtModel.find({ venueId: { $in: venueIds }, status: "active" }, { venueId: 1 }).lean();
  const minByCourt = await PricingRuleModel.aggregate<{ _id: Types.ObjectId; min: number }>([
    { $match: { courtId: { $in: courts.map((c) => c._id) } } },
    { $group: { _id: "$courtId", min: { $min: "$price" } } },
  ]);
  const minMap = new Map(minByCourt.map((m) => [String(m._id), m.min]));
  const stats = new Map<string, { courtCount: number; minPrice: number | null }>();
  for (const c of courts) {
    const key = String(c.venueId);
    const s = stats.get(key) ?? { courtCount: 0, minPrice: null };
    s.courtCount += 1;
    const min = minMap.get(String(c._id));
    if (min !== undefined) s.minPrice = s.minPrice === null ? min : Math.min(s.minPrice, min);
    stats.set(key, s);
  }
  return stats;
}

function toSummary(
  v: VenueDoc,
  sports: Map<string, SportDto>,
  stats: Map<string, { courtCount: number; minPrice: number | null }>
): VenueSummary {
  const s = stats.get(String(v._id));
  return {
    id: String(v._id),
    name: v.name,
    address: v.address,
    lng: v.location.coordinates[0],
    lat: v.location.coordinates[1],
    image: v.images[0],
    sports: v.sportIds.map((id) => sports.get(String(id))).filter((x): x is SportDto => !!x),
    openTime: v.openTime,
    closeTime: v.closeTime,
    ratingAvg: v.ratingAvg,
    ratingCount: v.ratingCount,
    courtCount: s?.courtCount ?? 0,
    minPrice: s?.minPrice ?? null,
    distanceM: v.distanceM !== undefined ? Math.round(v.distanceM) : undefined,
    status: v.status as VenueStatus,
  };
}

async function summarize(venues: VenueDoc[]) {
  const [sports, stats] = await Promise.all([
    sportMap(venues.flatMap((v) => v.sportIds)),
    courtStats(venues.map((v) => v._id)),
  ]);
  return venues.map((v) => toSummary(v, sports, stats));
}

/** Danh sách sân công khai: tìm theo tên/địa chỉ, môn, và vị trí (gần nhất trước). */
export async function listVenues(query: VenueListQuery, filter: Record<string, unknown> = { status: "active" }) {
  const match: Record<string, unknown> = { ...filter };
  if (query.sportId) match.sportIds = oid(query.sportId);
  if (query.q) {
    const rx = new RegExp(escapeRegex(query.q), "i");
    match.$or = [{ name: rx }, { address: rx }];
  }

  const nearby = query.lat !== undefined && query.lng !== undefined;
  const pipeline: PipelineStage[] = nearby
    ? [
        {
          $geoNear: {
            near: { type: "Point", coordinates: [query.lng!, query.lat!] },
            distanceField: "distanceM",
            maxDistance: query.radiusKm * 1000,
            query: match,
            spherical: true,
          },
        },
      ]
    : [{ $match: match }, { $sort: { ratingAvg: -1, createdAt: -1 } }];

  pipeline.push({
    $facet: {
      items: [{ $skip: (query.page - 1) * query.limit }, { $limit: query.limit }],
      total: [{ $count: "n" }],
    },
  });

  const [result] = await VenueModel.aggregate<{ items: VenueDoc[]; total: { n: number }[] }>(pipeline);
  return {
    items: await summarize(result.items),
    total: result.total[0]?.n ?? 0,
    page: query.page,
    limit: query.limit,
  };
}

async function courtDtos(venueId: Types.ObjectId, includeMaintenance: boolean): Promise<CourtDto[]> {
  const courts = await CourtModel.find({
    venueId,
    ...(includeMaintenance ? {} : { status: "active" }),
  })
    .sort({ name: 1 })
    .lean();
  const sports = await sportMap(courts.map((c) => c.sportId));
  return courts.map((c) => ({
    id: String(c._id),
    venueId: String(c.venueId),
    name: c.name,
    sport: sports.get(String(c.sportId)) ?? null,
    status: c.status as CourtDto["status"],
  }));
}

/** Chi tiết sân. Sân chưa duyệt/ẩn chỉ chủ sân hoặc admin xem được. */
export async function getVenue(id: string, user?: AuthUser): Promise<VenueDetail> {
  const venue = (await VenueModel.findById(id).lean()) as VenueDoc | null;
  if (!venue) throw new NotFoundError("Không tìm thấy sân");
  const canManage = !!user && (user.role === "admin" || String(venue.ownerId) === user.id);
  if (venue.status !== "active" && !canManage) throw new NotFoundError("Không tìm thấy sân");

  const [summary] = await summarize([venue]);
  return {
    ...summary,
    description: venue.description ?? undefined,
    phone: venue.phone ?? undefined,
    images: venue.images,
    ownerId: String(venue.ownerId),
    courts: await courtDtos(venue._id, canManage),
  };
}

function venueFields(input: Partial<CreateVenueInput>) {
  const { lat, lng, sportIds, ...rest } = input;
  return {
    ...rest,
    ...(sportIds ? { sportIds: sportIds.map(oid) } : {}),
    ...(lat !== undefined && lng !== undefined
      ? { location: { type: "Point" as const, coordinates: [lng, lat] } }
      : {}),
  };
}

async function assertSportsExist(ids: string[] | undefined) {
  if (!ids?.length) return;
  const count = await SportModel.countDocuments({ _id: { $in: ids.map(oid) } });
  if (count !== new Set(ids).size) throw new HttpError(400, "Có môn thể thao không tồn tại");
}

/** Chủ sân tạo -> chờ admin duyệt. Admin tạo -> hoạt động luôn. */
export async function createVenue(user: AuthUser, input: CreateVenueInput) {
  await assertSportsExist(input.sportIds);
  if (user.role !== "admin") {
    const pending = await VenueModel.countDocuments({ ownerId: user.id, status: "pending" });
    if (pending >= 3) throw new HttpError(429, "Bạn đang có 3 sân chờ duyệt. Vui lòng chờ admin duyệt trước khi thêm sân mới.");
  }
  // Khách hàng đăng ký sân đầu tiên thì trở thành chủ sân (app gọi /auth/refresh để nhận quyền mới)
  if (user.role === "customer") {
    await UserModel.updateOne({ _id: user.id, role: "customer" }, { $set: { role: "owner" } });
  }
  const venue = await VenueModel.create({
    ...venueFields(input),
    ownerId: user.id,
    status: user.role === "admin" ? "active" : "pending",
  });
  return getVenue(String(venue._id), { ...user, role: user.role === "customer" ? "owner" : user.role });
}

export async function updateVenue(user: AuthUser, id: string, input: UpdateVenueInput) {
  const venue = await assertCanManageVenue(id, user);
  if ((input.lat === undefined) !== (input.lng === undefined)) {
    throw new HttpError(400, "Cần gửi cả lat và lng khi đổi vị trí");
  }
  await assertSportsExist(input.sportIds);
  venue.set(venueFields(input));
  await venue.save();
  return getVenue(id, user);
}

export async function setVenueStatus(id: string, status: VenueStatus) {
  const before = await VenueModel.findByIdAndUpdate(id, { status });
  if (!before) throw new NotFoundError("Không tìm thấy sân");
  if (status === "active" && before.status !== "active") {
    void notify([before.ownerId], {
      type: "venue_approved",
      title: "Sân của bạn đã được duyệt",
      body: `${before.name} đã hiện cho khách đặt. Nhớ cài bảng giá cho từng sân con.`,
      data: { venueId: String(before._id) },
    });
  }
}

// ---------- Courts ----------

export async function createCourt(
  user: AuthUser,
  venueId: string,
  input: { name: string; sportId: string; status: "active" | "maintenance" }
) {
  const venue = await assertCanManageVenue(venueId, user);
  await assertSportsExist([input.sportId]);
  const court = await CourtModel.create({ ...input, venueId: venue._id });
  // Môn của sân con luôn có trong danh sách môn của venue
  await VenueModel.updateOne({ _id: venue._id }, { $addToSet: { sportIds: court.sportId } });
  return (await courtDtos(venue._id, true)).find((c) => c.id === String(court._id))!;
}

export async function updateCourt(
  user: AuthUser,
  courtId: string,
  input: Partial<{ name: string; sportId: string; status: "active" | "maintenance" }>
) {
  const court = await assertCanManageCourt(courtId, user);
  if (input.sportId) await assertSportsExist([input.sportId]);
  court.set(input);
  await court.save();
  if (input.sportId) await VenueModel.updateOne({ _id: court.venueId }, { $addToSet: { sportIds: court.sportId } });
  return (await courtDtos(court.venueId, true)).find((c) => c.id === courtId)!;
}

// ---------- Pricing ----------

function toPricingDto(r: { _id: Types.ObjectId; courtId: Types.ObjectId } & PricingRuleInput): PricingRuleDto {
  return {
    id: String(r._id),
    courtId: String(r.courtId),
    daysOfWeek: r.daysOfWeek,
    startTime: r.startTime,
    endTime: r.endTime,
    slotMinutes: r.slotMinutes,
    price: r.price,
  };
}

export async function listPricingRules(courtId: string): Promise<PricingRuleDto[]> {
  const rules = await PricingRuleModel.find({ courtId }).sort({ startTime: 1 }).lean();
  return rules.map((r) => toPricingDto(r as never));
}

/**
 * Thay toàn bộ bảng giá của sân con. Booking đã có giữ nguyên giá lúc đặt;
 * bảng giá mới chỉ áp dụng cho lượt đặt sau.
 */
export async function replacePricingRules(user: AuthUser, courtId: string, rules: PricingRuleInput[]) {
  const court = await assertCanManageCourt(courtId, user);
  const venue = await VenueModel.findById(court.venueId).lean();
  if (venue) {
    const open = toMin(venue.openTime);
    const close = toMin(venue.closeTime);
    const outside = rules.find((r) => toMin(r.startTime) < open || toMin(r.endTime) > close);
    if (outside) {
      throw new HttpError(
        400,
        `Khung ${outside.startTime}–${outside.endTime} nằm ngoài giờ mở cửa ${venue.openTime}–${venue.closeTime}`
      );
    }
  }
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      await PricingRuleModel.deleteMany({ courtId }, { session });
      if (rules.length) await PricingRuleModel.insertMany(rules.map((r) => ({ ...r, courtId })), { session });
    });
  } finally {
    await session.endSession();
  }
  return listPricingRules(courtId);
}

function toMin(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}
