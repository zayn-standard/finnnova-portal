/** Add business days, skipping Saturday and Sunday. Holidays are a TODO. */
export function addBusinessDays(start: Date, days: number): Date {
  const result = new Date(start.getTime());
  let added = 0;
  while (added < days) {
    result.setUTCDate(result.getUTCDate() + 1);
    const weekday = result.getUTCDay();
    if (weekday !== 0 && weekday !== 6) {
      added += 1;
    }
  }
  return result;
}

export function complaintDeadlines(receivedAt: Date) {
  return {
    acknowledgeDueAt: addBusinessDays(receivedAt, 2).toISOString(),
    reliantNoticeDueAt: addBusinessDays(receivedAt, 3).toISOString(),
    updateDueAt: addBusinessDays(receivedAt, 10).toISOString(),
    resolveDueAt: addBusinessDays(receivedAt, 15).toISOString(),
  };
}

export function withinRefundWindow(
  signedAt: Date,
  cancelledAt: Date,
  businessDays = 5,
): boolean {
  return cancelledAt.getTime() <= addBusinessDays(signedAt, businessDays).getTime();
}
