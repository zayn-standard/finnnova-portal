export function isValidAbaRouting(routing: string): boolean {
  const digits = routing.replace(/\D/g, "");
  if (!/^\d{9}$/.test(digits)) {
    return false;
  }
  const nums = digits.split("").map(Number);
  const checksum =
    3 * (nums[0] + nums[3] + nums[6]) +
    7 * (nums[1] + nums[4] + nums[7]) +
    (nums[2] + nums[5] + nums[8]);
  return checksum % 10 === 0;
}
