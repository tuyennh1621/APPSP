import { randomBytes } from "crypto";
import { UserModel } from "../modules/users/user.model";
import { CourtModel } from "../modules/venues/court.model";
import { PricingRuleModel } from "../modules/venues/pricingRule.model";
import { SportModel } from "../modules/venues/sport.model";
import { VenueModel } from "../modules/venues/venue.model";
import { hashPassword } from "../utils/password";

/**
 * Dữ liệu mẫu để chạy thử app. Chạy nhiều lần không tạo trùng (upsert theo tên).
 * Bật bằng biến môi trường SEED_DEMO=true; tắt đi khi có dữ liệu thật.
 */
const SPORTS = [
  { name: "Bóng đá mini", icon: "soccer" },
  { name: "Cầu lông", icon: "badminton" },
  { name: "Pickleball", icon: "pickleball" },
  { name: "Tennis", icon: "tennis" },
  { name: "Bóng rổ", icon: "basketball" },
];

type Price = { weekday: [number, number]; evening: number; weekend: number };

const VENUES: {
  name: string;
  address: string;
  lat: number;
  lng: number;
  sport: string;
  courts: string[];
  slotMinutes: 60 | 90;
  price: Price;
  description: string;
}[] = [
  {
    name: "Demo – Sân bóng mini Phú Nhuận",
    address: "Phan Xích Long, Phú Nhuận, TP.HCM",
    lat: 10.7996,
    lng: 106.6862,
    sport: "Bóng đá mini",
    courts: ["Sân 5 người A", "Sân 5 người B", "Sân 7 người"],
    slotMinutes: 90,
    price: { weekday: [300000, 0], evening: 500000, weekend: 550000 },
    description: "Cỏ nhân tạo, có đèn đêm, bãi giữ xe máy. Dữ liệu mẫu để chạy thử.",
  },
  {
    name: "Demo – CLB Cầu lông Quận 10",
    address: "Đường 3 Tháng 2, Quận 10, TP.HCM",
    lat: 10.7731,
    lng: 106.6679,
    sport: "Cầu lông",
    courts: ["Sân 1", "Sân 2", "Sân 3", "Sân 4"],
    slotMinutes: 60,
    price: { weekday: [70000, 0], evening: 120000, weekend: 130000 },
    description: "Sàn thảm, trần cao, cho thuê vợt. Dữ liệu mẫu để chạy thử.",
  },
  {
    name: "Demo – Pickleball Thủ Đức",
    address: "Xa lộ Hà Nội, TP. Thủ Đức, TP.HCM",
    lat: 10.8021,
    lng: 106.7353,
    sport: "Pickleball",
    courts: ["Sân P1", "Sân P2"],
    slotMinutes: 60,
    price: { weekday: [120000, 0], evening: 180000, weekend: 200000 },
    description: "Sân ngoài trời có mái che, có bán nước. Dữ liệu mẫu để chạy thử.",
  },
  {
    name: "Demo – Sân Tennis Tân Bình",
    address: "Cộng Hòa, Tân Bình, TP.HCM",
    lat: 10.8013,
    lng: 106.6526,
    sport: "Tennis",
    courts: ["Sân cứng 1", "Sân cứng 2"],
    slotMinutes: 60,
    price: { weekday: [150000, 0], evening: 250000, weekend: 280000 },
    description: "Mặt sân cứng, có huấn luyện viên theo giờ. Dữ liệu mẫu để chạy thử.",
  },
  {
    name: "Demo – Sân bóng mini Cầu Giấy",
    address: "Trần Thái Tông, Cầu Giấy, Hà Nội",
    lat: 21.0311,
    lng: 105.7896,
    sport: "Bóng đá mini",
    courts: ["Sân 1", "Sân 2"],
    slotMinutes: 90,
    price: { weekday: [280000, 0], evening: 450000, weekend: 500000 },
    description: "Gần trường học, có phòng thay đồ. Dữ liệu mẫu để chạy thử.",
  },
];

function pricingRules(price: Price, slotMinutes: 60 | 90) {
  // 05:00–17:00 giá ngày, 17:00–23:00 giá tối (slot 90 phút: 05:30–17:30–23:30 cho tròn khung)
  const [dayStart, split, end] = slotMinutes === 90 ? ["05:30", "17:30", "23:30"] : ["05:00", "17:00", "23:00"];
  return [
    { daysOfWeek: [1, 2, 3, 4, 5], startTime: dayStart, endTime: split, slotMinutes, price: price.weekday[0] },
    { daysOfWeek: [1, 2, 3, 4, 5], startTime: split, endTime: end, slotMinutes, price: price.evening },
    { daysOfWeek: [0, 6], startTime: dayStart, endTime: end, slotMinutes, price: price.weekend },
  ];
}

export async function seedDemo() {
  for (const s of SPORTS) {
    await SportModel.updateOne({ name: s.name }, { $setOnInsert: s }, { upsert: true });
  }
  const sportByName = new Map((await SportModel.find().lean()).map((s) => [s.name, s._id]));

  // Chủ sân mẫu: mật khẩu ngẫu nhiên, không đăng nhập được
  let owner = await UserModel.findOne({ phone: "0900000000" });
  if (!owner) {
    owner = await UserModel.create({
      name: "Chủ sân Demo",
      phone: "0900000000",
      role: "owner",
      passwordHash: await hashPassword(randomBytes(24).toString("hex")),
    });
  }

  let created = 0;
  for (const v of VENUES) {
    const sportId = sportByName.get(v.sport)!;
    const venue = await VenueModel.findOneAndUpdate(
      { name: v.name },
      {
        $setOnInsert: {
          name: v.name,
          ownerId: owner._id,
          address: v.address,
          description: v.description,
          location: { type: "Point", coordinates: [v.lng, v.lat] },
          sportIds: [sportId],
          openTime: "05:00",
          closeTime: v.slotMinutes === 90 ? "23:30" : "23:00",
          status: "active",
        },
      },
      { upsert: true, returnDocument: "after" }
    );
    for (const courtName of v.courts) {
      const court = await CourtModel.findOneAndUpdate(
        { venueId: venue._id, name: courtName },
        { $setOnInsert: { venueId: venue._id, name: courtName, sportId, status: "active" } },
        { upsert: true, returnDocument: "after" }
      );
      if (!(await PricingRuleModel.exists({ courtId: court._id }))) {
        await PricingRuleModel.insertMany(pricingRules(v.price, v.slotMinutes).map((r) => ({ ...r, courtId: court._id })));
        created++;
      }
    }
  }
  console.log(`Seed demo: ${SPORTS.length} môn, ${VENUES.length} sân; tạo bảng giá cho ${created} sân con mới`);
}
