/** A made-up inbox for tests: who wrote, what, and how many hours ago it came. Nobody in it is real. */
export const NOW = new Date("2027-01-05T10:05:00-06:00");
const at = hours => Math.round(NOW.getTime() / 1000 - hours * 3600);
export const LETTERS = [
  [20, "Sam Rivers", "sam@example.org", "Dinner on Friday?", 1, true, "Are you free for dinner on Friday at seven? We could try the new Thai place on 5th. Let me know by Wednesday."],
  [19, "Oak Street School", "office@oakstreet.example", "Early dismissal Thursday", 2, true, "Dear parents,\n\nSchool closes at 12:30 PM on Thursday, January 7. Please pick up your child by 12:45."],
  [18, "PowerCo", "billing@powerco.example", "Your January bill is ready", 3, true, "Your bill of $143.20 is due on January 18, 2027. Account number 4471."],
  [17, "Parcel Point", "ship@parcel.example", "Your package arrives tomorrow", 20, false, "Your order of AA batteries arrives Wednesday, January 6. Tracking number 1Z999AA10123456784."],
  [16, "Jennifer Walsh", "jwalsh@work.example", "Q4 report", 22, true, "Hi, could you send me the Q4 report by end of day Thursday? Also, the meeting moved to 3 PM on Friday. Thanks, Jen"],
  [15, "Dr. Patel's Office", "front@patel.example", "Appointment reminder", 26, false, "This is a reminder of your appointment on Tuesday, January 12 at 9:40 AM. Please arrive 15 minutes early."],
  [13, "Mike Torres", "mike.t@example.org", "Truck", 49, false, "Hey man, you can borrow the truck Saturday. Just fill the tank. My number is 555-0142."],
  [12, "Blue Sky Air", "no-reply@bluesky.example", "Your flight confirmation", 75, false, "Confirmation GX7K2P. Flight BS1482, March 14, Chicago to Lisbon, departs 6:25 PM."],
];
export const headOf = letter => ({ folder: "INBOX", uid: letter[0], from: [{ name: letter[1], address: letter[2] }], to: [], subject: letter[3], when: at(letter[4]), unread: letter[5] });
/** The mail commands of the app, answered from this inbox. Whatever would be sent is put into `sent`. */
export const mailbox = (sent = []) => (command, args) => {
  if (command === "mail_accounts") return [{ id: "a1", name: "Kay", address: "kay@example.org" }];
  if (command === "mail_list") { const { find } = args, has = l => (!find.unread || l[5]) && `${l[1]} ${l[2]}`.toLowerCase().includes(find.from.toLowerCase()) && `${l[3]} ${l[6]}`.toLowerCase().includes(find.words.toLowerCase()); return { heads: LETTERS.filter(has).map(headOf), unread: LETTERS.filter(l => l[5]).length, more: false }; }
  if (command === "mail_read") { const l = LETTERS.find(one => one[0] === args.uid); return { ...headOf(l), cc: [], replyTo: [], text: l[6], files: [], id: `${l[0]}@example.org`, thread: [], cut: false }; }
  if (command === "mail_mark") return null;
  if (command === "mail_send") { sent.push(args); return ""; }
  if (command === "calendar_links") return [];
  throw new Error("Not in this stand-in");
};
