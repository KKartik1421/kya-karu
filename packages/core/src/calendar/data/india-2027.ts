/**
 * Major holidays and festivals in India, 2027, across religions.
 *
 * Source: drikpanchang.com Indian calendar 2027 (the founder's rule: use one
 * popular Indian calendar, ADR 0016), spot-checked against timeanddate.com,
 * which also supplied the gazetted / restricted / observance type.
 * Where the two disagree, drikpanchang's date is used (noted inline).
 * Colleges publish their own calendars, which override this list.
 *
 * `weekday` is copied from the source; a test checks it against the real
 * calendar to catch typos.
 */
import type { NationalHolidayList } from './types';

export const INDIA_2027: NationalHolidayList = {
  year: 2027,
  country: 'IN',
  source: 'drikpanchang.com Indian calendar 2027 (spot-checked: timeanddate.com)',
  holidays: [
    { date: '2027-01-01', weekday: 'Friday', name: "New Year's Day", religion: 'National', type: 'restricted' },
    { date: '2027-01-14', weekday: 'Thursday', name: 'Lohri', religion: 'Sikh', type: 'restricted' },
    // timeanddate gives 14 Jan; drikpanchang (Sun's transit into Makara) gives 15 Jan.
    { date: '2027-01-15', weekday: 'Friday', name: 'Makar Sankranti', religion: 'Hindu', type: 'restricted' },
    { date: '2027-01-15', weekday: 'Friday', name: 'Pongal', religion: 'Hindu', type: 'restricted' },
    { date: '2027-01-15', weekday: 'Friday', name: 'Guru Gobind Singh Jayanti', religion: 'Sikh', type: 'restricted' },
    { date: '2027-01-26', weekday: 'Tuesday', name: 'Republic Day', religion: 'National', type: 'gazetted' },
    { date: '2027-02-11', weekday: 'Thursday', name: 'Vasant Panchami', religion: 'Hindu', type: 'restricted' },
    { date: '2027-02-19', weekday: 'Friday', name: 'Chhatrapati Shivaji Maharaj Jayanti', religion: 'Regional', type: 'restricted' },
    { date: '2027-02-20', weekday: 'Saturday', name: 'Guru Ravidas Jayanti', religion: 'Regional', type: 'restricted' },
    { date: '2027-03-06', weekday: 'Saturday', name: 'Maha Shivaratri', religion: 'Hindu', type: 'restricted' },
    { date: '2027-03-10', weekday: 'Wednesday', name: 'Eid-ul-Fitr', religion: 'Muslim', type: 'gazetted', mayShift: true },
    // Parsi New Year by drikpanchang's reckoning (Jamshedi Navroz); timeanddate lists 15 Aug.
    { date: '2027-03-21', weekday: 'Sunday', name: 'Parsi New Year (Navroz)', religion: 'Parsi', type: 'restricted' },
    { date: '2027-03-21', weekday: 'Sunday', name: 'Holika Dahan', religion: 'Hindu', type: 'restricted' },
    // drikpanchang and timeanddate: 22 Mar. (The DoPT office list reportedly shows 23 Mar.)
    { date: '2027-03-22', weekday: 'Monday', name: 'Holi', religion: 'Hindu', type: 'gazetted' },
    { date: '2027-03-26', weekday: 'Friday', name: 'Good Friday', religion: 'Christian', type: 'gazetted' },
    { date: '2027-03-28', weekday: 'Sunday', name: 'Easter', religion: 'Christian', type: 'restricted' },
    { date: '2027-04-07', weekday: 'Wednesday', name: 'Ugadi / Gudi Padwa', religion: 'Hindu', type: 'restricted' },
    { date: '2027-04-14', weekday: 'Wednesday', name: 'Baisakhi', religion: 'Sikh', type: 'restricted' },
    { date: '2027-04-14', weekday: 'Wednesday', name: 'Ambedkar Jayanti', religion: 'National', type: 'restricted' },
    { date: '2027-04-15', weekday: 'Thursday', name: 'Ram Navami', religion: 'Hindu', type: 'gazetted' },
    { date: '2027-04-19', weekday: 'Monday', name: 'Mahavir Jayanti', religion: 'Jain', type: 'gazetted' },
    { date: '2027-05-17', weekday: 'Monday', name: 'Eid-ul-Adha (Bakrid)', religion: 'Muslim', type: 'gazetted', mayShift: true },
    { date: '2027-05-20', weekday: 'Thursday', name: 'Buddha Purnima', religion: 'Buddhist', type: 'gazetted' },
    { date: '2027-06-06', weekday: 'Sunday', name: 'Islamic New Year', religion: 'Muslim', type: 'observance', mayShift: true },
    // drikpanchang: 15 Jun; timeanddate: 16 Jun.
    { date: '2027-06-15', weekday: 'Tuesday', name: 'Muharram (Ashura)', religion: 'Muslim', type: 'gazetted', mayShift: true },
    { date: '2027-07-05', weekday: 'Monday', name: 'Rath Yatra', religion: 'Hindu', type: 'restricted' },
    { date: '2027-07-18', weekday: 'Sunday', name: 'Guru Purnima', religion: 'Hindu', type: 'observance' },
    { date: '2027-08-15', weekday: 'Sunday', name: 'Independence Day', religion: 'National', type: 'gazetted' },
    { date: '2027-08-15', weekday: 'Sunday', name: 'Milad-un-Nabi', religion: 'Muslim', type: 'gazetted', mayShift: true },
    { date: '2027-08-17', weekday: 'Tuesday', name: 'Raksha Bandhan', religion: 'Hindu', type: 'restricted' },
    { date: '2027-08-25', weekday: 'Wednesday', name: 'Janmashtami', religion: 'Hindu', type: 'gazetted' },
    { date: '2027-09-04', weekday: 'Saturday', name: 'Ganesh Chaturthi', religion: 'Hindu', type: 'restricted' },
    { date: '2027-09-12', weekday: 'Sunday', name: 'Onam', religion: 'Hindu', type: 'restricted' },
    { date: '2027-09-30', weekday: 'Thursday', name: 'Navratri begins', religion: 'Hindu', type: 'observance' },
    { date: '2027-10-02', weekday: 'Saturday', name: 'Gandhi Jayanti', religion: 'National', type: 'gazetted' },
    { date: '2027-10-07', weekday: 'Thursday', name: 'Durga Ashtami', religion: 'Hindu', type: 'restricted' },
    { date: '2027-10-08', weekday: 'Friday', name: 'Maha Navami', religion: 'Hindu', type: 'restricted' },
    { date: '2027-10-09', weekday: 'Saturday', name: 'Dussehra', religion: 'Hindu', type: 'gazetted' },
    { date: '2027-10-18', weekday: 'Monday', name: 'Karwa Chauth', religion: 'Hindu', type: 'restricted' },
    { date: '2027-10-28', weekday: 'Thursday', name: 'Narak Chaturdashi', religion: 'Hindu', type: 'restricted' },
    { date: '2027-10-29', weekday: 'Friday', name: 'Diwali', religion: 'Hindu', type: 'gazetted' },
    { date: '2027-10-30', weekday: 'Saturday', name: 'Govardhan Puja', religion: 'Hindu', type: 'restricted' },
    { date: '2027-10-31', weekday: 'Sunday', name: 'Bhai Dooj', religion: 'Hindu', type: 'restricted' },
    { date: '2027-11-04', weekday: 'Thursday', name: 'Chhath Puja', religion: 'Hindu', type: 'restricted' },
    { date: '2027-11-14', weekday: 'Sunday', name: 'Guru Nanak Jayanti', religion: 'Sikh', type: 'gazetted' },
    { date: '2027-12-12', weekday: 'Sunday', name: "Hazrat Ali's Birthday", religion: 'Muslim', type: 'restricted', mayShift: true },
    { date: '2027-12-25', weekday: 'Saturday', name: 'Christmas', religion: 'Christian', type: 'gazetted' },
  ],
};
