import { request } from "shared/api/request";
import { SYSTEM } from "shared/api/endpoints";
import { pickData } from "shared/api/pickers";

export const SystemAPI = {
  async policy(key) {
    const res = await request(SYSTEM.POLICY(key));
    return pickData(res);
  },

  // 은행 계좌 정보 조회
  async bankAccount() {
    return this.policy("bankAccount");
  },

  async updatePolicy(key, value) {
    const res = await request(SYSTEM.POLICY(key), {
      method: "PUT",
      body: { value },
    });
    return pickData(res);
  },
};