/**
 * Trips are added in Holidays & exams and nowhere else (ADR 0049). Ticket booking is worked out
 * per trip: Leave analysis, Today's booking card, reminders, Bunty's chat and the calendar file
 * all read it from here.
 */
import { BOOKING_RULES, bookingPlan, compareDates, type BookingPlan, type IsoDate } from '@kyakaru/core/calendar';
import type { AppData, PlannedLeave } from './store';

/** A sick day needs no ticket; every other trip might. */
export const needsTicket = (l: PlannedLeave) => !/🤒|\bsick\b/i.test(l.name);

/** The trip's name without its leading emoji. */
export const tripName = (l: PlannedLeave) => l.name.replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, '') || 'Trip';

/** Booking for every upcoming trip that needs a ticket, soonest booking first. */
export function tripBookings(data: AppData, today: IsoDate): { trip: PlannedLeave; plan: BookingPlan }[] {
  const rule = BOOKING_RULES[data.travel?.mode ?? 'train'];
  return (data.leaves ?? [])
    .filter((l) => compareDates(l.from, today) > 0 && needsTicket(l))
    .map((trip) => ({ trip, plan: bookingPlan(trip.from, rule, today) }))
    .filter((b) => b.plan.status !== 'gone')
    .sort((a, b) => compareDates(a.plan.opensOn, b.plan.opensOn));
}

/** The next trip whose booking matters, if any. */
export function nextTripBooking(data: AppData, today: IsoDate) {
  return tripBookings(data, today)[0] ?? null;
}
