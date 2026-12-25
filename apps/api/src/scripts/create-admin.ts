/**
 * Tạo (hoặc nâng quyền) tài khoản admin đầu tiên.
 * Cách dùng: npm run create-admin -w apps/api -- <phone> <password> "<name>"
 */
import mongoose from "mongoose";
import { Password, VnPhone } from "@booking-sport/shared";
import { env } from "../config/env";
import { UserModel } from "../modules/users/user.model";
import { hashPassword } from "../utils/password";

async function main() {
  const [phoneArg, passwordArg, name = "Admin"] = process.argv.slice(2);
  if (!phoneArg || !passwordArg) {
    console.error('Cách dùng: create-admin <phone> <password> "<name>"');
    process.exit(1);
  }
  const phone = VnPhone.parse(phoneArg);
  const password = Password.parse(passwordArg);

  await mongoose.connect(env.MONGODB_URI);
  const user = await UserModel.findOneAndUpdate(
    { phone },
    {
      $set: { role: "admin", status: "active", passwordHash: await hashPassword(password) },
      $setOnInsert: { name, phone },
      $inc: { tokenVersion: 1 },
    },
    { upsert: true, returnDocument: "after" }
  );
  console.log(`Admin sẵn sàng: ${user.phone} (${user._id})`);
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
