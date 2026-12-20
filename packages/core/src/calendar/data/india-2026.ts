/**
 * Major holidays and festivals in India, 2026, across religions.
 *
 * Source: drikpanchang.com Indian calendar 2026 (ADR 0016), spot-checked against
 * timeanddate.com, which also supplied the gazetted / restricted / observance type.
 * Where the two disagree, drikpanchang's date is used (noted inline).
 * Guru Gobind Singh Jayanti is not listed for 2026 by either site, so it is left out.
 */
import type { NationalHolidayList } from './types';

export const INDIA_2026: NationalHolidayList = {
  year: 2026,
  country: 'IN',
  source: 'drikpanchang.com Indian calendar 2026 (spot-checked: timeanddate.com)',
  holidays: [
    { date: '2026-01-01', weekday: 'Thursday', name: "New Year's Day", religion: 'National', type: 'restricted' },
    // timeanddate: 3 Jan.
    { date: '2026-01-02', weekday: 'Friday', name: "Hazrat Ali's Birthday", religion: 'Muslim', type: 'restricted', mayShift: true },
    { date: '2026-01-13', weekday: 'Tuesday', name: 'Lohri', religion: 'Sikh', type: 'observance' },
    { date: '2026-01-14', weekday: 'Wednesday', name: 'Makar Sankranti', religion: 'Hindu', type: 'restricted' },
    { date: '2026-01-14', weekday: 'Wednesday', name: 'Pongal', religion: 'Hindu', type: 'restricted' },
    { date: '2026-01-23', weekday: 'Friday', name: 'Vasant Panchami', religion: 'Hindu', type: 'restricted' },
    { date: '2026-01-26', weekday: 'Monday', name: 'Republic Day', religion: 'National', type: 'gazetted' },
    { date: '2026-02-01', weekday: 'Sunday', name: 'Guru Ravidas Jayanti', religion: 'Regional', type: 'restricted' },
    { date: '2026-02-15', weekday: 'Sunday', name: 'Maha Shivaratri', religion: 'Hindu', type: 'restricted' },
    { date: '2026-02-19', weekday: 'Thursday', name: 'Chhatrapati Shivaji Maharaj Jayanti', religion: 'Regional', type: 'restricted' },
    { date: '2026-03-03', weekday: 'Tuesday', name: 'Holika Dahan', religion: 'Hindu', type: 'restricted' },
    { date: '2026-03-04', weekday: 'Wednesday', name: 'Holi', religion: 'Hindu', type: 'gazetted' },
    { date: '2026-03-19', weekday: 'Thursday', name: 'Ugadi / Gudi Padwa', religion: 'Hindu', type: 'restricted' },
    // timeanddate: 21 Mar.
    { date: '2026-03-20', weekday: 'Friday', name: 'Eid-ul-Fitr', religion: 'Muslim', type: 'gazetted', mayShift: true },
    // Navroz by drikpanchang's reckoning; timeanddate lists 15 Aug.
    { date: '2026-03-20', weekday: 'Friday', name: 'Parsi New Year (Navroz)', religion: 'Parsi', type: 'restricted' },
    { date: '2026-03-26', weekday: 'Thursday', name: 'Ram Navami', religion: 'Hindu', type: 'gazetted' },
    { date: '2026-03-31', weekday: 'Tuesday', name: 'Mahavir Jayanti', religion: 'Jain', type: 'gazetted' },
    { date: '2026-04-03', weekday: 'Friday', name: 'Good Friday', religion: 'Christian', type: 'gazetted' },
    { date: '2026-04-05', weekday: 'Sunday', name: 'Easter', religion: 'Christian', type: 'restricted' },
    { date: '2026-04-14', weekday: 'Tuesday', name: 'Baisakhi', religion: 'Sikh', type: 'restricted' },
    { date: '2026-04-14', weekday: 'Tuesday', name: 'Ambedkar Jayanti', religion: 'National', type: 'restricted' },
    { date: '2026-05-01', weekday: 'Friday', name: 'Buddha Purnima', religion: 'Buddhist', type: 'gazetted' },
    // timeanddate: 28 May.
    { date: '2026-05-27', weekday: 'Wednesday', name: 'Eid-ul-Adha (Bakrid)', religion: 'Muslim', type: 'gazetted', mayShift: true },
    { date: '2026-06-17', weekday: 'Wednesday', name: 'Islamic New Year', religion: 'Muslim', type: 'observance', mayShift: true },
    { date: '2026-06-26', weekday: 'Friday', name: 'Muharram (Ashura)', religion: 'Muslim', type: 'gazetted', mayShift: true },
    { date: '2026-07-16', weekday: 'Thursday', name: 'Rath Yatra', religion: 'Hindu', type: 'restricted' },
    { date: '2026-07-29', weekday: 'Wednesday', name: 'Guru Purnima', religion: 'Hindu', type: 'observance' },
    { date: '2026-08-15', weekday: 'Saturday', name: 'Independence Day', religion: 'National', type: 'gazetted' },
    { date: '2026-08-26', weekday: 'Wednesday', name: 'Milad-un-Nabi', religion: 'Muslim', type: 'gazetted', mayShift: true },
    { date: '2026-08-26', weekday: 'Wednesday', name: 'Onam', religion: 'Hindu', type: 'restricted' },
    { date: '2026-08-28', weekday: 'Friday', name: 'Raksha Bandhan', religion: 'Hindu', type: 'restricted' },
    { date: '2026-09-04', weekday: 'Friday', name: 'Janmashtami', religion: 'Hindu', type: 'gazetted' },
    { date: '2026-09-14', weekday: 'Monday', name: 'Ganesh Chaturthi', religion: 'Hindu', type: 'restricted' },
    { date: '2026-10-02', weekday: 'Friday', name: 'Gandhi Jayanti', religion: 'National', type: 'gazetted' },
    { date: '2026-10-11', weekday: 'Sunday', name: 'Navratri begins', religion: 'Hindu', type: 'observance' },
    { date: '2026-10-19', weekday: 'Monday', name: 'Durga Ashtami', religion: 'Hindu', type: 'restricted' },
    { date: '2026-10-19', weekday: 'Monday', name: 'Maha Navami', religion: 'Hindu', type: 'restricted' },
    { date: '2026-10-20', weekday: 'Tuesday', name: 'Dussehra', religion: 'Hindu', type: 'gazetted' },
    { date: '2026-10-29', weekday: 'Thursday', name: 'Karwa Chauth', religion: 'Hindu', type: 'restricted' },
    { date: '2026-11-08', weekday: 'Sunday', name: 'Narak Chaturdashi', religion: 'Hindu', type: 'restricted' },
    { date: '2026-11-08', weekday: 'Sunday', name: 'Diwali', religion: 'Hindu', type: 'gazetted' },
    // timeanddate: 9 Nov.
    { date: '2026-11-10', weekday: 'Tuesday', name: 'Govardhan Puja', religion: 'Hindu', type: 'restricted' },
    { date: '2026-11-11', weekday: 'Wednesday', name: 'Bhai Dooj', religion: 'Hindu', type: 'restricted' },
    { date: '2026-11-15', weekday: 'Sunday', name: 'Chhath Puja', religion: 'Hindu', type: 'restricted' },
    { date: '2026-11-24', weekday: 'Tuesday', name: 'Guru Nanak Jayanti', religion: 'Sikh', type: 'gazetted' },
    { date: '2026-12-23', weekday: 'Wednesday', name: "Hazrat Ali's Birthday", religion: 'Muslim', type: 'restricted', mayShift: true },
    { date: '2026-12-25', weekday: 'Friday', name: 'Christmas', religion: 'Christian', type: 'gazetted' },
  ],
};
