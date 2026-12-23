// people.js: the people in the building and what they say.
//
// Who: the guard at the front desk, a handful of staff who turn up in different spots each visit, an RLA on every
// dorm floor, and three professors. Some stand or sit, some walk a short beat along a corridor.
//
// Talking: the player only ever chooses their own line. Each line belongs to a topic; the reply is assembled from
// parts (an opener that fits the person's mood today, a core line for that role and topic, sometimes a closing tag),
// drawn from shuffled bags so nothing repeats until the bag is empty. The state of the game leaks in: the hour, a
// mattress on your head, how many windows are broken. Everything written here is fit for a school hallway.
import * as THREE from 'three';
import { makePerson } from './player.js';
import { pose } from './figure.js';
import { paint, solidMaterial, clock } from './look.js';
import { nameTag } from './online.js';

const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const SKIN = ['#e3b58f', '#c98f66', '#a5704a', '#7a4f33', '#f0c9a8', '#5c3b28'], HAIR = ['#1c1917', '#3b2a1e', '#6b4a2b', '#8a8a8a', '#2a2220', '#b08a55'];
const SHIRT = ['#e9edf2', '#9db4d1', '#3f5d7a', '#6d7f5a', '#7a4a52', '#c9b79c', '#44506b'], LEGS = ['#23252c', '#2f3440', '#4a4037', '#1d2738'];
const look = (o = {}) => ({ skin: pick(SKIN), hair: pick(HAIR), top: pick(SHIRT), legs: pick(LEGS), style: pick(['short', 'short', 'long', 'bun', 'afro', 'short']), build: 0.92 + Math.random() * 0.2, hood: false, shoes: pick(['#2b2d33', '#4a4037', '#e9e9ea']), ...o });

// ---- who is where. Coordinates are the building's own (see interior.js); level 0 is the 1st floor.
const SPOTS = [ // places a member of staff might be today: [title, level, x, z, facing, optional beat to walk to]
  ['Mail desk attendant', 0, -4.6, -7.9, Math.PI], ['Program coordinator', 1, -3.9, -6, 0, [-3.9, 4]],
  ['IT support', -2, 5.3, -6, 0, [5.3, 8]], ['Facilities staff', -3, 3.4, -11, 0, [3.4, -5]], ['Events coordinator', -1, -2, 4, Math.PI / 2, [1.5, 6]],
  ['Student life staff', 2, -3, 1.5, -Math.PI / 2, [3, 1.5]], ['Admissions staff', 0, -1.5, 6.5, Math.PI / 2],
];
export function cast() {
  const staff = shuffle(SPOTS).slice(0, 5).map(([name, level, x, z, yaw, beat], k) => ({ id: `staff${k}`, name, role: 'staff', level, x, z, yaw, beat, look: look() }));
  const rlas = [3, 4, 5, 6, 7].map(level => ({ id: `rla${level}`, name: `RLA · Floor ${level + 1}`, role: 'rla', level, x: -2.6, z: 5.4, yaw: Math.PI / 2, beat: [4, 5.4], look: look({ top: '#57068c', hood: true }) }));
  return [
    { id: 'guard', name: 'Security guard', role: 'guard', level: 0, x: 5.5, z: 9.6, yaw: Math.PI * 0.85, seated: true, look: look({ top: '#1f2a44', legs: '#161a24' }) },
    { id: 'cheng', name: 'Dr. Cheng', role: 'prof', subject: 'Global Works', level: 2, x: -2.6, z: -14.1, yaw: Math.PI, look: look({ top: '#3a3f4a', legs: '#23252c' }) },
    { id: 'sam', name: 'Professor Sam', role: 'prof', subject: 'Writing as Exploration', level: -2, x: -7.4, z: 0.4, yaw: -Math.PI / 2, look: look({ top: '#6d7f5a' }) },
    // the professors are found in their own classrooms and nowhere else: Cheng and Rubin share the one on the 3rd floor, Sam has B205, Volpe has B109
    { id: 'rubin', name: 'Dr. Rubin', role: 'prof', subject: 'Arts and Culture', level: 2, x: 1.4, z: -13.6, yaw: Math.PI, wheelchair: true, look: look({ top: '#44506b' }),
      own: { class: ['This week in Arts and Culture: one painting, ninety minutes. Bring opinions.', 'Look at it for a full minute before you say anything. Then say less than you planned.', 'The slides will not be posted. The painting was not posted either. You had to go and see it.'] } },
    { id: 'volpe', name: 'Dr. Volpe', role: 'prof', subject: 'International Economics', level: -1, x: 7.1, z: -12.9, yaw: Math.PI / 2, look: look({ top: '#5a4632', legs: '#2f3440', style: 'short', hair: '#8a8a8a' }),
      own: { class: ['Supply, demand, and why a slice costs what it costs across the street.', 'Today: comparative advantage. You are comparatively advantaged at arriving late.', 'International Economics. Yes, you chose it. No, you cannot return it.', 'Everything is a trade-off. Including this conversation.'], hi: ['Ah, a market participant.', 'Good {day}. Did you bring a calculator, or only optimism?', 'Hello. The elective welcomes you.'] } },
    { id: 'drame', name: 'Ms. Drame', role: 'advisor', level: 1, x: -2.1, z: 8.7, yaw: Math.PI, mood: 'bright', look: look({ skin: '#6b4630', hair: '#1c1917', style: 'bun', top: '#b5536b', legs: '#2f3440', build: 0.96 }) },
    { id: 'anderson', name: 'Mr. Charles Anderson', role: 'director', level: 1, x: 4.1, z: -7.2, yaw: Math.PI, beat: [4.6, 4.6], look: look({ top: '#2c3340', legs: '#23252c', style: 'short', hair: '#3b3b3b', build: 1.04, shoes: '#2b2d33' }) },
    { id: 'linhua', name: 'Linhua Zhou', role: 'maker', level: 5, x: 0.9, z: 2.6, yaw: Math.PI / 2, mood: 'bright', look: look({ top: '#57068c', hood: true, style: 'short', hair: '#1c1917', skin: '#e3b58f', legs: '#23252c', shoes: '#e9e9ea' }), pack: true },
    ...[['Your roommate', 5, 4.4, -5.2, Math.PI, [4.4, 4.9]], ['A first-year', 0, -2.0, 5.3, Math.PI / 2], ['An upperclassman', 3, 4.5, 5.2, 0, [-4.3, 5.4]], ['A classmate', -2, 0.6, 7.2, -Math.PI / 2, [3.4, 7.6]], ['Someone from your floor', -3, 2.2, 6.4, Math.PI / 2], ['A classmate', 2, -5.5, 0.2, Math.PI / 2]]
      .map(([name, level, x, z, yaw, beat], k) => ({ id: `peer${k}`, name, role: 'peer', level, x, z, yaw, beat, pack: Math.random() < 0.6, look: look({ hood: Math.random() < 0.7, top: pick(['#57068c', '#3f5d7a', '#2b2d33', '#7a4a52', '#6d7f5a', '#c9b79c', '#d9d4c8']), shoes: '#e9e9ea' }) })),
    { id: 'ninth', name: 'Kannon Davis', // the one student found on the 9th floor, by name (Linhua's instruction)
      role: 'peer', level: 8, x: 3.6, z: 10.4, yaw: -Math.PI / 2, pack: false, look: look({ hood: true, top: '#2b2d33', legs: '#23252c', shoes: '#e9e9ea', skin: '#f0cdb0', hair: '#7a5a38', style: 'short' }),
      own: { hi: ['Oh. You found it.', 'Shh. Close the elevator behind you.', 'Welcome to nine. Take a mattress, leave a mattress.'], ninth: ['It is quiet. Nobody counts anything up here.', 'I come up here to think. And to nap. Mostly to nap.', 'You did not see me. I did not see you. That is the rule of nine.'], secret: ['The pile never gets smaller. I have stopped asking why.', 'The RLAs know. They are just tired.'] } },
    ...staff, ...rlas,
  ];
}

function wheelchair() {
  const parts = [], add = (g, col) => { g.deleteAttribute('uv'); parts.push(paint(g.index ? g.toNonIndexed() : g, col)); };
  add(new THREE.BoxGeometry(0.5, 0.06, 0.48).translate(0, 0.5, 0.02), '#23252c'); add(new THREE.BoxGeometry(0.5, 0.5, 0.05).translate(0, 0.76, 0.26), '#23252c');
  for (const s of [-1, 1]) {
    add(new THREE.CylinderGeometry(0.31, 0.31, 0.04, 18).rotateZ(Math.PI / 2).translate(s * 0.29, 0.31, 0.12), '#3a3d44');
    add(new THREE.CylinderGeometry(0.25, 0.25, 0.045, 18).rotateZ(Math.PI / 2).translate(s * 0.29, 0.31, 0.12), '#9aa0a6');
    add(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 10).rotateZ(Math.PI / 2).translate(s * 0.22, 0.08, -0.34), '#3a3d44');
    add(new THREE.BoxGeometry(0.03, 0.03, 0.5).translate(s * 0.26, 0.66, 0.0), '#9aa0a6'); add(new THREE.BoxGeometry(0.03, 0.4, 0.03).translate(s * 0.22, 0.28, -0.3), '#9aa0a6');
    add(new THREE.BoxGeometry(0.03, 0.03, 0.14).translate(s * 0.22, 1.0, 0.33), '#23252c');
  }
  add(new THREE.BoxGeometry(0.4, 0.03, 0.14).translate(0, 0.14, -0.4), '#3a3d44');
  const geo = parts[0].clone(); // merge by hand: all non-indexed with position, normal, color
  const P = [], N = [], C = []; for (const g of parts) { P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); C.push(...g.attributes.color.array); }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return new THREE.Mesh(geo, solidMaterial());
}

// ---- what the player can say, by topic. {t} is how to address this person.
const ASK = {
  how: ['How are you doing today, {t}?', 'Good {day}, {t}. How is it going?', 'Hi, {t}! Surviving the week?'],
  class: ['What are we doing in class this week?', 'Is the reading actually required? Asking for a friend.', 'Any chance of an extension? Hypothetically.'],
  where: ['Do you know where my class is? I have been walking in circles.', 'Quick question: which floor am I supposed to be on?'],
  ninth: ["What's actually on the 9th floor?", 'Has anyone ever been up to the 9th floor?'],
  mattress: ['If a mattress went missing, hypothetically, who would notice?', 'Is there a rule about moving mattresses between floors?'],
  food: ["What's good to eat around here?", 'Is the Domino\'s across the street a food group?'],
  advice: ['Any advice for a first-year?', 'What do you wish students knew?'],
  secret: ['Tell me something nobody tells first-years.', 'What is the strangest thing you have seen in this building?'],
  carrying: ['Please ignore the mattress.', 'This is not what it looks like. It is a mattress, but still.'],
  glass: ['Did you hear glass breaking earlier?', 'So, about the windows...'],
  late: ['Why are you still here this late?', 'Do you ever go home?'],
  budget: ['Could student activities pay for a pizza night?', 'Is there any money left in the activities budget?', 'How much would it cost to get a ping-pong tournament approved?'],
  event: ['I want to start a club. Who approves that?', 'Can we hold an event on the 3rd floor this weekend?', 'What does it take to get an event approved around here?'],
  sorry: ['I\'m sorry I hit you. That was not okay.', 'About earlier. I\'m sorry.', 'I owe you an apology.'],
  pingpong: ['Want to play ping-pong?', 'Ping-pong. You and me. Now.', 'Fancy a game?'],
  room: ['Nice room. How is living here?', 'So this is your side?', 'How do you fit everything in here?'], roommate: ['How is your roommate?', 'Where is your roommate, anyway?'],
  bye: ['Have a good {wish}!', 'See ya!', 'Alright, take care!', 'Gotta run. Have a good one!', 'Catch you later!', 'Thanks! Have a good {wish}.', 'I should get going. See you around!'],
};
// the short prompt shown for each topic: one or two words standing in for the whole line
export const LABEL = { how: 'Small talk', class: 'Ask about class', where: 'Ask the way', ninth: 'The 9th floor', mattress: 'Mattresses', food: 'Food', advice: 'Ask advice', secret: 'Secrets', carrying: 'Explain yourself', glass: 'The windows', late: 'So late?', budget: 'Funding', event: 'Events', sorry: 'Apologise', room: 'Their room', roommate: 'Roommate', pingpong: 'Ping-pong?', bye: 'Leave' };
const MATTRESS_SORRY = ['Sorry about the mattress. I will bring it back. Probably.', 'I should not have taken your mattress while you were on it.', 'About your mattress. That was me. Sorry.'];
const NAMES = ['Maya', 'Jordan', 'Priya', 'Diego', 'Wei', 'Amara', 'Noah', 'Sofia', 'Kenji', 'Leila', 'Marcus', 'Hana', 'Tomas', 'Zoe', 'Ravi', 'Elena', 'Kofi', 'Mina', 'Lucas', 'Aisha', 'Theo', 'Nadia', 'Omar', 'Ivy', 'Jun', 'Camila', 'Felix', 'Yara']; // the students who live in the dorm rooms: made up, every one
const RAN_SORRY = ['Sorry I ran off earlier.', 'About earlier. I should not have run.', 'I owe you an apology for running.'];
const PEER_ASK = { sorry: ['My bad for hitting you. For real.', 'Okay, I\'m sorry I hit you.'], how: ['Hey! How\'s it going?', 'Yo, how was class?', 'Hi! Are you surviving?'], class: ['Did you do the reading?', 'What do we even have due this week?', 'Is it just me or is Global Works never leaving Antiquity?'], bye: ['See ya!', 'Later!', 'Alright, I\'m out. See you!', 'Catch you later!', 'Bye! Have a good {wish}.'] };
const TITLE = { guard: 'officer', staff: 'there', rla: 'there', prof: 'Professor', advisor: 'Ms. Drame', director: 'Mr. Anderson', peer: '', maker: '' };

// ---- what they say back: R[role][topic], with 'any' as the fallback role
const R = {
  any: {
    warm: ['There you are! Good to see you.', 'Oh good, it is you.', 'Hello, you. What do you need? Anything.'],
    cold: ['Oh. You.', 'What do you want.', 'Make it quick.'],
    pingpong: ['You are on.', 'One game. I have a meeting.', 'Fine. Prepare to lose.', 'Go easy on me.'],
    pingpongNo: ['After what you did? No.', 'I do not play with people who hit me.'],
    // a fist bump for students, a wave for everyone else, and what you get instead from someone you hit
    wave: ['Oh, hello!', 'Hi there.', 'Good {day}!', '*waves back*'],
    leftHanging: ['Not after earlier.', '...No.', 'You hit me. I remember.'],
    // catching you at it: calling out, the confrontation, and how each answer lands
    hey: ['Hey! Stop right there.', 'Excuse me! You. Yes, you.', 'Hold on. Don\'t move.'],
    confront: ['I saw that. Do you want to explain yourself?', 'So. Are we going to talk about what you just did?', 'That was not okay, and you know it. Well?'],
    cSorry: ['Okay. I\'m writing it down, but thank you for being honest.', 'That\'s one on your record. Don\'t make it two.', 'Fine. One write-up. Walk it off.'],
    believed: ['...Huh. Okay. I must have seen it wrong.', 'Really? Alright. Carry on, I guess.', 'I\'m too tired to argue. Go.'],
    caughtLying: ['I was standing right here. That\'s two write-ups: one for the hit, one for the story.', 'No. I watched you do it. Double for lying.', 'Nice try. Two.'],
    blamed: ['Your roommate. Again. I\'m going to have a word with them.', 'Of course it was. Tell them I\'m looking for them.', 'I have heard a lot about this roommate. Fine. This once.'],
    caught: ['Running makes it two. You know that, right?', 'Got you. Two write-ups, and you\'re out of breath.', 'You ran. In a hallway. Two.'],
    sawGlass: ['I SAW that. That\'s a write-up.', 'The window?! Really? Write-up.', 'I\'m standing RIGHT here. Write-up.'],
    // being hit, being bonked with a mattress, meeting you again afterwards, and being apologised to (once is not always enough)
    hit: ['Ow! What was that for?', 'Excuse me?!', 'Did you just... hit me?', 'Hey! Hands to yourself.'],
    bonk: ['Did you just hit me with a mattress?', 'That was... soft. Still rude.', 'Bonk. Really?', 'I have been hit with worse. Never with bedding.'],
    grudge: ['Oh. It\'s you.', 'Keep your hands where I can see them.', 'Are you going to hit me again?', 'I remember you.'],
    sorry: ['...Fine. Apology accepted.', 'Okay. We\'re good. Don\'t do it again.', 'Thank you. That\'s all I wanted.', 'Water under the bridge. Mostly.'],
    sorryNot: ['That\'s one apology. I\'m going to need another.', 'Hm. Ask me again later.', 'I heard you. I\'m not there yet.'],
    how: ['Doing well, thank you for asking.', 'Can\'t complain. Well, I can, but I won\'t.', 'Busy, but the good kind of busy.', 'Better now that it\'s almost {next}.', 'I\'m good. Are you getting enough sleep?'],
    where: ['Classrooms are on B2, B1 and the 3rd floor. If it starts with B, go down.', 'B205 is right out of the elevator on B2. Everything else, follow the confused students.', 'Check your schedule, then check it again. It\'s usually the 3rd floor.'],
    ninth: ['The 9th floor is closed. That\'s all there is to say about it.', 'Nothing up there. Which is exactly why nobody needs to go.', 'I\'ve heard it\'s just storage. I have also heard other things.', 'Officially? It\'s closed. Unofficially? It\'s also closed.'],
    mattress: ['Why would a mattress go missing? ...Why are you asking?', 'They\'re counted. I think. Somebody counts them.', 'Please leave the mattresses where they are. I\'m begging you.'],
    food: ['Domino\'s is right across the street. It has kept this building alive for years.', 'The vending room on the 1st floor, if you\'re desperate. Domino\'s, if you\'re honest.', 'There\'s a whole city out there. Walk two blocks in any direction.'],
    advice: ['Go to class. It sounds obvious. It isn\'t.', 'Learn where the laundry room is before you need it. It\'s on B3.', 'Talk to your professors. They\'re people. Mostly.', 'Sleep. Seriously. The 2 a.m. version of you makes poor decisions.', 'Explore the city. You live five blocks from the White House.'],
    secret: ['The printer on B3 works about half the time. Plan around that.', 'The mailroom on B3 has free supplies. Everyone knows. Nobody says it.', 'The 3rd-floor reading room has the best light in the building.', 'The spiral stairs only go from B2 to the 2nd floor. People find that out the hard way.'],
    carrying: ['...Is that a mattress?', 'I\'m going to pretend I didn\'t see that.', 'That had better be going back where it came from.', 'You know what, I don\'t want to know.'],
    glass: ['I heard something. I was hoping it was nothing.', 'How many is it now? {n}? Please stop.', 'Facilities is going to have a long week.'],
    late: ['Somebody has to be here.', 'I could ask you the same thing. It\'s {time}.', 'I\'m leaving any minute. I have been saying that for an hour.'],
    bye: ['You too!', 'You too. Take care.', 'See ya!', 'Thanks, you too.', 'Bye now!', 'Later! Have a good {wish}.', 'You as well. See you around.'],
    hi: ['Hello there.', 'Hi! What can I do for you?', 'Oh, hello.', 'Good {day}.'],
    done: ['Anyway, I should get back to it.', 'I\'ve got to get on with things. Good talking to you.', 'Right, back to work for me.'],
  },
  guard: {
    wave: ['*nods*', 'Good {day}. Swipe in.', 'Hello. Still watching you.'],
    hey: ['HEY. Do not move.', 'Stop. Right. There.'],
    confront: ['I\'ve got you on four cameras. Start talking.', 'I watch this lobby for a living. Explain.'],
    caught: ['I ran track in school. Two write-ups.', 'Nobody outruns the front desk. Two.'],
    sawGlass: ['That\'s building property! Write-up.', 'I am LOOKING at you. Write-up.'],
    hit: ['That\'s assault. On a guard. At a desk.', 'You did NOT just do that.', 'I am on camera. So are you.', 'Twenty years at this desk. Twenty.'],
    bonk: ['A mattress. You hit a guard with a mattress.', 'Put it back, and then we talk about what just happened.'],
    grudge: ['ID. Now. And step back.', 'You again. Hands out of your pockets.', 'I wrote your name down. In pen.'],
    sorry: ['Alright. Clean slate. Swipe in properly.', 'Accepted. Don\'t make me regret it.'],
    sorryNot: ['One "sorry" does not cover hitting security. Come back with another.', 'I\'ll think about it. Keep walking.'],
    how: ['All quiet. That\'s how I like it.', 'Doing fine. Did you swipe in?', 'Good. Nobody has set off the alarm today, so, very good.'],
    ninth: ['Nobody goes to the 9th floor. I check the cameras. Mostly.', 'It\'s closed. If you\'ve been up there, I don\'t want to hear about it.', 'You didn\'t hear this from me, but the elevator button still works. Don\'t.'],
    mattress: ['I watch that door all day. A mattress does not just walk out. ...Does it?', 'Every year. Every single year, somebody tries.', 'If I see one go past this desk, we\'re going to have a conversation.'],
    glass: ['Was that you? Tell me that wasn\'t you.', '{n} windows. I\'m going to need you to stand over there and think about it.', 'I\'m writing a report. It\'s getting long.'],
    carrying: ['Stop right there. Is that a mattress?', 'Put. It. Back.', 'I have seen a lot at this desk. That\'s a new one this week.'],
    hi: ['Hello. ID?', 'Hey there. Everything all right?', 'Hello. You live here, right?'],
    bye: ['You too. Stay safe.', 'Have a good one.', 'You too. Swipe in next time.', 'See ya. Stay out of trouble.'],
    advice: ['Carry your ID. Swipe in. Don\'t prop the door.', 'Don\'t lose your key. The return box is on B3.', 'Be nice to the front desk. We remember.'],
  },
  staff: {
    hit: ['Hey! I\'m going to have to email someone about that.', 'Ow! I was being helpful!', 'That is not what "reach out" means.', 'I will be mentioning this in the newsletter.'],
    grudge: ['Oh. Hello. From over there, please.', 'I sent an email about you.'],
    how: ['Good! It\'s been a day of emails. So many emails.', 'I\'m well. Are you finding everything okay?', 'Great, thanks. There\'s an event on the 3rd floor later, you should come.'],
    where: ['Tell me the room number and I\'ll point. B109 is at the end of the B1 hallway, if that helps.', 'Third floor for Global Works, B2 for writing. The auditorium is on B1.'],
    advice: ['Read your NYU email. We send important things. Sometimes.', 'Come to the events. There\'s usually food.', 'If you need something, ask. That\'s what we\'re here for.'],
    secret: ['The meeting room on the 2nd floor is the one students are allowed to book. Hardly anyone does.', 'There are photos of alumni all over the 2nd floor. One of them is very famous. I won\'t say which.'],
    hi: ['Hi! Can I help you find something?', 'Hello! You look lost. Are you lost?', 'Oh hi. Good {day}.'],
  },
  rla: {
    wave: ['Hey hey!', 'Hi! Quiet hours at eleven.', 'Oh hi! Floor event Thursday.'],
    confront: ['Okay. Floor meeting, just you and me, right now. What was that?', 'I am required to ask: what are you doing?'],
    cSorry: ['Thank you. I still have to write it up. I hate this part.', 'Okay. One write-up. Please don\'t make me do another.'],
    blamed: ['Your roommate is on thin ice with me already. Fine.'],
    sawGlass: ['That is SO many forms for me. Write-up.', 'Not on my floor! Write-up.'],
    hit: ['I am writing this up in my head right now.', 'That is so many violations at once.', 'We have a floor meeting about this now. Thanks.', 'Ow! I bought you snacks!'],
    bonk: ['That mattress has a room number on it, and so do you.'],
    grudge: ['Hey. We need to talk about boundaries.', 'I haven\'t filed it yet. Yet.', 'Oh good, the hitter.'],
    sorry: ['Okay. Thank you. I won\'t write it up.', 'Apology accepted. Come to the floor event and we\'re even.'],
    how: ['Good! Tired. Good and tired.', 'I\'m doing well. How\'s your roommate situation?', 'Fine! Quiet hours start at eleven, just so you know.'],
    ninth: ['Residents are not allowed on the 9th floor. I have to say that.', 'Don\'t. I would have to write it up, and I hate paperwork.', 'If your roommate keeps going up there, tell them I know.'],
    mattress: ['If a mattress leaves this floor I\'m the one who gets the email.', 'Every mattress has a room. Every room has a mattress. Keep it that way.', 'I counted them on Monday. I will count them again.'],
    carrying: ['Whose room did that come from?', 'No. Nope. Turn around.', 'I\'m going to count to three and that mattress is going to be back on a bed.'],
    advice: ['Come to floor events. I buy the snacks myself.', 'Lock your door. Carry your key. I can only let you in so many times.', 'The lounge has a Switch. Be kind and take turns.'],
    secret: ['The lounge lights are on a sensor. Wave if they go out.', 'The common room is the quietest place to study after ten.'],
    hi: ['Hey! Everything okay on the floor?', 'Hi! Do you need to be let in again?', 'Oh, hey.'],
    late: ['I\'m on duty. Why are you up? It\'s {time}.', 'Rounds. Go to bed.'],
  },
  advisor: { // the academic advisor: warm, and on your side
    wave: ['Hi, sweetheart!', 'Well, hello there!'],
    hit: ['Baby. No.', 'Oh! Now who taught you that? Not me.', 'We do NOT do that. Come here. Why are we doing that?', 'I am going to count to ten, and then we\'re going to talk.'],
    bonk: ['Did you just bop me with a mattress? Child.'],
    grudge: ['Mm-hm. Look who it is.', 'You and I are having a conversation today.'],
    sorry: ['Thank you, sweetheart. I knew you had it in you.', 'Come here. We\'re fine. Don\'t you ever.'],
    how: ['I\'m doing wonderfully, thank you, sweetheart. How are YOU doing? Really.', 'Oh, I\'m blessed. Come here, tell me how your week is going.', 'Better now that you stopped by. Have you eaten today?'],
    where: ['Come, I\'ll walk you if you need. B2 for writing, the 3rd floor for Global Works.', 'You\'re never lost in this building, baby, it only goes up and down.'],
    advice: ['Come see me before it becomes a problem, not after. My door is open.', 'Nobody expects you to have it all figured out your first year. I certainly didn\'t.', 'Call home once in a while. And drink some water.', 'Pick the classes that make you curious. The rest works itself out.'],
    secret: ['I know every one of you by name. Yes, you too.', 'I keep snacks in my office for the hard days. Don\'t tell the others.'],
    ninth: ['Now why would you want to go up there? Stay where I can find you.', 'The 9th floor is closed, honey. Let\'s keep it that way.'],
    mattress: ['I am going to pretend I did not hear that, and you are going to pretend you did not ask.'],
    carrying: ['Oh my goodness. Baby, what are you doing with that?', 'Put that back before somebody sees you. I didn\'t see a thing.'],
    food: ['There is more to life than Domino\'s, I promise. But I understand.', 'Go get a real meal. There are good places on 14th Street.'],
    hi: ['Well, hello! Look who it is.', 'Hi, sweetheart! Come in, come in.', 'There you are. I was just thinking about you.'],
    bye: ['You too, sweetheart. Take care of yourself, okay?', 'Bye, baby. Come back anytime, I mean it.', 'You too! Be good. Or at least be careful.'],
    late: ['I\'m finishing up. You should be resting, you have class tomorrow.'],
  },
  director: { // head of staff: every student activity, and every dollar for one, crosses his desk
    wave: ['Hello. Is this about a form?', 'Good {day}. Keep the receipts.'],
    confront: ['That is going to need a form, a meeting and an apology. Start with the apology.', 'I have ten minutes before my next meeting. Explain it in two.'],
    caughtLying: ['I read budgets for a living. I know a made-up story when I hear one. Two.'],
    sawGlass: ['Do you know what that pane costs? I do. Write-up.'],
    hit: ['There is no form for that. I checked.', 'That is coming out of somebody\'s budget.', 'I am going to pretend that was a very aggressive handshake.', 'Denied. Whatever that was: denied.'],
    bonk: ['Is that a mattress? Do you know what those cost?'],
    grudge: ['You. I have a line item with your name on it.', 'Before you ask: no.'],
    sorry: ['Accepted. Put it in writing and we\'ll call it closed.', 'Fine. Approved. The apology, I mean.'],
    sorryNot: ['I\'ll need that in writing. And then again in person.', 'Partial approval. Come back with the rest.'],
    how: ['Busy. There are eleven forms on my desk and nine of them are yours.', 'I\'m well, thank you. Did you submit the request, or are you about to ask me in the hallway?', 'Good. It\'s a good day. Nothing is over budget yet.'],
    budget: ['Approved. Keep the receipts. All of them. I mean it.', 'Put it in writing, tell me how many people are coming, and I\'ll sign it.', 'How much? ...No. Ask me again with a smaller number.', 'There is money. There is always a little money. There is never as much as you think.', 'Pizza I can approve. I approved pizza last week, and the week before. I see a pattern.', 'Denied. Kindly. Come back with a plan and I\'ll look at it properly.'],
    event: ['Everything goes through me. Fill in the form, give me a week, and don\'t put up posters before I say yes.', 'The 3rd floor is free on Saturday. If you clean up after, it\'s yours.', 'A club needs five members, a purpose, and a budget I can read. Bring me all three.', 'I like the idea. I\'ll like it more on paper.', 'Yes, with conditions. There are always conditions.'],
    ninth: ['No event has ever been approved for the 9th floor, and none will be.', 'The 9th floor is not a venue. Next question.'],
    mattress: ['A mattress costs more than your whole event budget. Leave them where they are.', 'If one goes missing it comes out of somebody\'s budget, and it won\'t be mine.'],
    carrying: ['Is that... No. I am not approving whatever this is.', 'I hope there\'s a form for that. There isn\'t. Put it back.'],
    glass: ['Do you know what a pane of glass costs? I do. I approve the invoices.', '{n} windows. I\'m going to need a much bigger line in the budget.'],
    advice: ['Plan your event two weeks out, not two days.', 'Keep your receipts. I will ask for them.', 'Ask. The worst I can say is no, and I say yes more often than people think.', 'Get involved in something. That\'s what the budget is for.'],
    secret: ['There\'s more money for student activities than students ever ask for. Don\'t tell everyone.', 'I have never once said no to a request that came with a clear plan.'],
    hi: ['Hello. Is this about an event, or about money? It\'s usually one of the two.', 'Good {day}. What can I approve for you?', 'Ah. I was hoping to run into a student who has a plan.'],
    bye: ['You too. Send me the form.', 'Likewise. And keep the receipts.', 'Have a good one. My door is open, and so is my inbox.'],
    late: ['Budgets don\'t balance themselves.', 'Signing things. I\'ll go home when the pile does.'],
  },
  peer: { // other students: they have the same classes, the same Domino's, the same opinions about the 9th floor
    warm: ['AYY, there they are.', 'My favourite person in this building.', 'Yo! I was just talking about you. Good things.'],
    cold: ['Oh no.', 'Not you.', 'I am busy. Forever.'],
    swapped: ['Why does my door say Room 4? I live in Room 2.', 'Someone swapped the signs. I sat in the wrong room for an hour.', 'Did you do the signs? Be honest. It was funny.'],
    pingpong: ['Bet. Loser buys Domino\'s.', 'You are on. I have been practising.', 'Finally. Nobody ever asks.', 'First to five. No spin serves.'],
    // the ones who live here: woken up, found in their own room, robbed of a mattress, and what they say about the room and the roommate
    woken: ['Mmf. What. What time is it?', 'I have a nine a.m. Why are you in my room?', 'Five more minutes. Wait. Who are you?', 'Is it a fire drill? Please say it is not a fire drill.'],
    myRoom: ['Um. This is my room.', 'Oh! Hi. Did I leave the door open again?', 'Are you lost? The lounge is that way.', 'Welcome to 200 square feet of mine.'],
    mattressGone: ['DID YOU JUST TAKE MY MATTRESS?', 'I was ON that!', 'Hey! That is load-bearing!', 'Not again. NOT AGAIN.'],
    room: ['It is 200 square feet and I love every one of them.', 'The desk light is the only thing keeping me going.', 'My roommate claimed the good side. I am over it. I am not over it.', 'We are not allowed candles, so I have nine fake ones.', 'The hutch holds four books and a lot of regret.'],
    roommate: ['My roommate is either asleep or on the 9th floor. No in between.', 'We have a system. I am not sure they know about the system.', 'They microwave fish. I will say no more.', 'Great, actually. We have spoken twice.'],
    bump: ['Ayy.', 'Respect.', 'My guy.', 'Bet.', 'W.', 'We move.', 'Real one.'],
    leftHanging: ['Nah. Not after that.', 'You are on fist bump probation.', 'Hand\'s busy. Being hurt.'],
    hit: ['OW. What was that for?!', 'Bro?!', 'Okay, okay, I\'ll do the reading!', 'What is WRONG with you?', 'Not the face, I have a presentation!'],
    bonk: ['Did you just bonk me with a MATTRESS?', 'Okay, that was actually funny.', 'Pillow fight rules: I get one back.'],
    grudge: ['Oh great, it\'s the puncher.', 'You owe me a slice.', 'Are we cool, or are you going to swing again?'],
    sorry: ['Fine. But you\'re buying Domino\'s.', 'It\'s cool. That was kind of funny, honestly.', 'Okay. We\'re good. Weirdo.'],
    how: ['Dead. I had Global Works at nine. Still Antiquity, by the way.', 'Honestly? Thriving. I slept six whole hours.', 'I have three essays due and I am standing here talking to you, so, great.', 'Good! I think. Ask me after Writing as Exploration.', 'Tired. Always tired. You?'],
    class: ['Did you do the Arts and Culture reading? No? Good, me neither.', 'Writing as Exploration is fine until you have to actually explore.', 'There are three core classes and I am behind in four of them.', 'The elective is the only one I picked and somehow it\'s the hardest.', 'If I hear the word Antiquity one more time I\'m moving to B3.'],
    ninth: ['My roommate goes up there all the time. I\'m not saying anything else.', 'I heard it\'s just empty. I also heard that\'s where the mattresses go.', 'Nobody\'s allowed, which is exactly why everybody wants to.', 'Take the elevator and press 9. Worst case, you get a story out of it.'],
    mattress: ['I didn\'t take it. I\'m just saying, if I did, it\'d be funny.', 'Someone on 7 is sleeping on two. I respect it.', 'Whose is it this time?', 'It\'s tradition. You can\'t fight tradition.'],
    carrying: ['NO WAY. Whose is that?!', 'Oh my god, you\'re actually doing it. Go, go, go.', 'I saw nothing. Need a hand with the elevator?', 'Take it to 9. That\'s where they all end up.'],
    glass: ['Was that YOU? I heard it from the lounge.', '{n} windows?! You\'re insane. Do another one.', 'The guard is going to lose it.'],
    food: ['Domino\'s. It\'s always Domino\'s. It\'s right there.', 'I\'ve had vending machine Cheez-Its for dinner twice this week.', 'If you\'re going across the street, get me a slice.', 'There\'s a Red Bull machine on 1. That counts as food.'],
    advice: ['Do your laundry on a Tuesday morning. Trust me.', 'Don\'t take the 9 a.m. if you can help it. You can\'t help it.', 'The reading room on 3 is the only place I get anything done.', 'Make friends with your RLA before you need to be let in at 2 a.m.'],
    secret: ['The punching bag on B3 fixes most things.', 'You can break the reading room window and get onto the balcony. Don\'t tell anyone I said that.', 'Free stuff in the mailroom on B3. Everybody calls it the other thing.', 'The piano on B2 is always covered, but it works.'],
    hi: ['Oh hey!', 'Yo! Where are you headed?', 'Hey, what\'s up?', 'Hi! Have you eaten?', 'Oh, it\'s you. Hi.'],
    bye: ['See ya!', 'Later!', 'You too! Text me.', 'Bye! See you in class. Unfortunately.', 'Peace.', 'Catch you later.'],
    late: ['Essay. Due at midnight. Don\'t talk to me.', 'I could ask you the same thing. It\'s {time}.', 'Sleep is a suggestion.'],
    done: ['Okay I actually have to go do my reading.', 'Anyway. I should go pretend to study.'],
  },
  maker: { // Linhua Zhou, who asked for all of this to exist
    bump: ['Ayy! Thanks for playing.', 'Respect. Go break something.', 'W. Tell your friends.'],
    hit: ['You hit the person who made the building. Bold.', 'I can delete you, you know.', 'Ow! I gave you a double jump!', 'That\'s going in the patch notes.'],
    bonk: ['The mattresses were MY idea, and this is how you use them?'],
    grudge: ['Oh, it\'s the one who hits the developer.', 'I\'m adding a rule about you.'],
    sorry: ['Okay, we\'re good. Go break a window instead.', 'Forgiven. Tell your friends to play.'],
    how: ['Good! I basically live here. Twice, now: once for real and once in here.', 'Pretty good. I asked for this whole building to be built, you know.', 'Tired, but look around. Not bad for a first-year, right?'],
    secret: ['I told them to make it like GTA 6. This is what a browser can do. I\'ll take it.', 'Every floor in here is from my memory. If a room is wrong, that\'s on me.', 'The mattresses were my idea. You\'re welcome.'],
    ninth: ['My roommate goes up there. That\'s the whole reason the 9th floor is in the game.', 'I made sure you could get up there. Officially you can\'t. Unofficially, press 9.'],
    hi: ['Hey! I\'m Linhua. Welcome to my building.', 'Oh hi! You found me.', 'Hey, what\'s up? I\'m Linhua.'],
    bye: ['See ya! Break a window for me.', 'Later! Tell your friends to play.', 'You too! Go steal a mattress.'],
  },
  prof: {
    wave: ['Hello. See you in class.', 'Ah, hello.', 'Good {day}. Have you done the reading?'],
    hit: ['That will be reflected in participation.', 'I see we\'ve moved past office hours.', 'In thirty years of teaching, that is a first.', 'I\'m going to assume that was a metaphor.'],
    bonk: ['Was that... bedding?', 'An unusual rebuttal.'],
    grudge: ['Ah. The student with the strong opinions.', 'I trust today will be a discussion, not a demonstration.'],
    sorry: ['Thank you. Now we can go back to arguing about the reading.', 'Accepted. Write me five hundred words on restraint. I\'m joking. Mostly.'],
    sorryNot: ['I appreciate it. I\'d appreciate it more twice.', 'Noted. Let\'s see how the week goes.'],
    how: ['Very well, thank you. Have you done the reading?', 'I\'m well. It\'s kind of you to ask.', 'Good, thank you. I hope the semester is treating you fairly.'],
    class: ['This week in {subject}: the reading, a discussion, and then more reading.', 'Come prepared to talk. That\'s most of it.', 'It\'s on the syllabus. It has always been on the syllabus.', 'The reading is required. It was required last week as well.', 'Ask me about an extension before the deadline, not after.'],
    where: ['{subject} meets where it always meets. I\'ll see you there.', 'If you\'re looking for my class, you\'ve found the right person and the wrong time.'],
    ninth: ['I teach. I don\'t give tours of closed floors.', 'I\'m told it\'s closed. I\'d treat that as an answer.'],
    mattress: ['That sounds like a question for Residential Life, not for me.', 'I\'m going to assume this is for a creative writing assignment.'],
    carrying: ['I won\'t ask. Please don\'t bring it to class.', 'An unusual choice of study aid.'],
    advice: ['Start the essay earlier than you think you need to.', 'Come to office hours. Hardly anyone does, and it helps.', 'Read slowly. It\'s not a race.', 'Ask the question you think is too simple. Someone else has it too.'],
    secret: ['Professors can tell who did the reading. Every time.', 'A good question in class is worth more than a perfect answer.'],
    hi: ['Hello. Good to see you outside of class.', 'Good {day}.', 'Hello! Did you have a question about the course?'],
    bye: ['You too. See you in class.', 'Thank you, you too.', 'Take care. Do the reading.', 'Have a good {wish}. Don\'t be late tomorrow.'],
    late: ['Grading. There\'s always grading.', 'I could ask the same of you. Is the essay finished?'],
  },
};
const MOOD = {
  bright: { open: ['', '', 'Ha! ', 'Well. ', 'Hm. '], tag: ['', '', ' Anything else?', ' Have a great {day}!'] },
  tired: { open: ['', 'Mm. ', 'Honestly? ', '*sigh* '], tag: ['', '', ' I need a coffee.', ' Is it Friday yet?'] },
  busy: { open: ['', 'Quick answer. ', 'Sure. ', 'One second. Okay. '], tag: ['', '', ' I\'ve got a meeting in five.', ' Was that everything?'] },
};

export function createPeople({ interior, origin }) {
  const [ox, oz] = origin, people = [], probe = { x: 0, y: 0, z: 0 };
  const add = def => {
    const fig = makePerson(def.look), g = new THREE.Group();
    fig.pack.visible = !!def.pack; // students carry a backpack, staff do not
    g.add(fig.group);
    if (def.wheelchair) { fig.group.position.set(0, 0.12, 0.04); g.add(wheelchair()); }
    g.position.set(def.x, interior.Y(def.level), def.z); g.rotation.y = def.yaw;
    interior.levels[def.level].group.add(g);
    const p = { ...def, voice: 150 + Math.random() * 150, g, fig, home: [def.x, def.z], to: def.beat ? 1 : 0, phase: Math.random(), wait: Math.random() * 3, mood: def.mood || pick(Object.keys(MOOD)), amp: 0, bags: {}, talking: false, faceYaw: def.yaw };
    people.push(p); return p;
  };
  for (const def of cast()) add(def);
  // ---- who lives here. Four students to a dorm floor, each with a bed in one of its rooms. At night they are in it,
  // asleep; by day some are in their rooms and the rest are out (at class, at Domino's, on the 9th floor). Who is where
  // is rolled again now and then, but never on the floor you are standing on: nobody blinks out in front of you.
  const names = shuffle(NAMES), clear = (i, x, z) => ![[0, 0], [0.33, 0], [-0.33, 0], [0, 0.33], [0, -0.33]].some(([a, b]) => interior.solid(x + ox + a, interior.Y(i) + 1, z + oz + b, interior.Y(i)));
  for (let i = 3; i <= 7; i++) {
    const roomOf = (x, z) => interior.roomAt({ x: x + ox, y: interior.Y(i), z: z + oz }), beds = shuffle(interior.beds.filter(b => b.level === i && /^Dorm room/.test(roomOf(b.x, b.z)))); let made = 0; const stood = []; // where this floor's residents stand: two beds side by side share the gap between them, and only one of the two sleepers gets it
    for (const b of beds) { if (made >= 4) break; const room = roomOf(b.x, b.z);
      const spot = [[1.15, 0], [-1.15, 0], [1.15, 0.8], [-1.15, 0.8], [1.15, -0.8], [-1.15, -0.8]].map(([a, c]) => [b.x + a, b.z + c]).find(([x, z]) => clear(i, x, z) && roomOf(x, z) === room && !stood.some(s => Math.hypot(s[0] - x, s[1] - z) < 0.75)); if (!spot) continue; stood.push(spot);
      const p = add({ id: `res${i}-${made}`, name: `${names[(i * 4 + made) % names.length]} · ${room.replace('Dorm room', 'Room')}`, role: 'peer', level: i, floor: i, resident: true, bed: b, room, x: spot[0], z: spot[1], yaw: Math.atan2(-(b.x - spot[0]), -(b.z - spot[1])) + Math.PI, pack: false, look: look({ hood: Math.random() < 0.7, top: pick(['#57068c', '#3f5d7a', '#2b2d33', '#7a4a52', '#6d7f5a', '#c9b79c', '#d9d4c8', '#9db4d1']), legs: pick(['#23252c', '#5a6a8a', '#6f747c']), shoes: '#e9e9ea' }) });
      const cover = new THREE.BoxGeometry(0.86, 0.1, 1.15).translate(0, 0.16, -0.72).toNonIndexed(); cover.deleteAttribute('uv'); p.blanket = new THREE.Mesh(paint(cover, '#3d4a66'), solidMaterial()); p.blanket.visible = false; p.g.add(p.blanket); // a blanket for when they are in bed
      made++; }
  }
  const residents = () => people.filter(p => p.resident);
  // Someone on their way somewhere is called to something else (or sent home): whoever was waiting on the first walk is
  // told it did not happen. Without this that promise never settles, and whatever awaited it (popcorn, the stage, a
  // call to maintenance, a confrontation) waits for ever.
  const called = p => { const b = p.busy; if (!b) return; p.busy = null; b.res(b.kind === 'approach' ? false : 'lost'); };
  const settle = (p, how) => { // 'asleep' in their bed, 'home' on their feet in their room, 'out' and not in the building at all
    if (p.bed.sleeper === p) p.bed.sleeper = null; called(p);
    p.out = how === 'out'; p.asleep = how === 'asleep'; p.level = p.out ? -99 : p.floor; p.g.visible = !p.out; p.blanket.visible = p.asleep; p.fig.shadow.visible = !p.asleep; p.shove = null; p.off = false;
    if (p.asleep) { const north = Math.abs(p.bed.ry) < 1; p.bed.sleeper = p; p.g.position.set(p.bed.x, interior.Y(p.floor) + 0.7 + 0.2 * (p.bed.stack ? p.bed.stack.length : 0), p.bed.z + (north ? 0.88 : -0.88)); p.g.rotation.y = p.faceYaw = north ? 0 : Math.PI; p.fig.group.rotation.x = -Math.PI / 2; if (p.tag) p.tag.position.set(0, 0.75, -0.9); }
    else { p.g.position.set(p.home[0], interior.Y(p.floor), p.home[1]); p.fig.group.rotation.x = 0; p.g.rotation.y = p.faceYaw = p.yaw; if (p.tag) p.tag.position.set(0, 2.02, 0); }
  };
  const roll = (hour, except = null) => { const night = hour >= 23 || hour < 7;
    for (const p of residents()) { if (p.floor === except || p.talking || p.busy || p.grudge > 0 || p.pinned) continue; const r = Math.random(), how = night ? (r < 0.8 ? 'asleep' : 'home') : r < 0.45 ? 'home' : r < 0.55 ? 'asleep' : 'out'; settle(p, how === 'asleep' && !p.bed.m ? 'home' : how); } }; // (nobody sleeps on a bare frame: no mattress, no sleep)
  roll(clock.hour); let rollIn = 40;
  const bag = (p, key, lines) => { let b = p.bags[key]; if (!b || !b.length) b = p.bags[key] = shuffle(lines); return b.pop(); };
  const fill = (s, p, ctx) => s.replaceAll(', {t}', TITLE[p.role] ? `, ${TITLE[p.role]}` : '').replaceAll('{t}', TITLE[p.role]).replaceAll('{wish}', ctx.day === 'evening' ? 'night' : 'day').replaceAll('{day}', ctx.day).replaceAll('{time}', ctx.time).replaceAll('{n}', ctx.windows).replaceAll('{subject}', p.subject || 'class').replaceAll('{next}', ctx.day === 'morning' ? 'lunch' : ctx.day === 'afternoon' ? 'five' : 'bedtime');
  const lines = (p, topic) => p.own?.[topic] || R[p.role][topic] || ((p.role === 'maker' || p.role === 'peer') && R.peer[topic]) || ((p.role === 'advisor' || p.role === 'director') && R.staff[topic]) || R.any[topic];
  // a goodbye answers the one it was given: "you too" follows a wish ("have a good day"), never a plain "see ya"
  const WISH = /have a good|take care/i, YOU_TOO = /\byou (too|as well)\b|^likewise/i;

  // move someone a step in a direction, sliding along whatever the player would slide along
  const step = (p, ux, uz, len) => { probe.x = p.g.position.x + ux * len + ox; probe.y = interior.Y(p.level); probe.z = p.g.position.z + uz * len + oz; interior.collide(probe, 0.34); p.g.position.x = probe.x - ox; p.g.position.z = probe.z - oz; };
  function drive(p, dt, level, state) {
    const b = p.busy; if (b.via && b.via.length && Math.hypot(b.via[0].x - ox - p.g.position.x, b.via[0].z - oz - p.g.position.z) < 0.45) b.via.shift(); // through that doorway: on to the next
    const goal = b.via && b.via.length ? b.via[0] : b.pos, last = goal === b.pos, dx = goal.x - ox - p.g.position.x, dz = goal.z - oz - p.g.position.z, d = Math.hypot(dx, dz) || 1e-3, gone = level !== p.level || state === 'gone', held = state === 'busy' && b.kind !== 'approach', end = v => { p.busy = null; p.off = !p.seated && !p.wheelchair; p.away = 1.2; p.back = (b.all || []).slice(0, (b.all || []).length - (b.via ? b.via.length : 0)).reverse(); p.stuck = 0; b.res(v); }; // (p.back: the doorways they came through, for the walk home)
    if (!held) b.t += dt; // a chase does not run down its clock, or catch anyone, while the player is in a panel or an elevator: they wait at the doors
    if (b.kind === 'approach') { if (gone || b.t > (b.limit || 4)) return end(false); if (last && d < 1.25) return end(true); }
    else if (b.kind === 'shout') { if (gone || b.t > 1.2) return end('lost'); }
    else { if (gone || b.t > 8) return end('lost'); if (d < 0.9 && !held) return end('caught'); }
    const speed = b.kind === 'approach' ? 2.2 : b.kind === 'chase' && !(held && d < 1.4) ? 5 : 0;
    if (speed) step(p, dx / d, dz / d, Math.min(d, speed * dt));
    p.faceYaw = Math.atan2(-dx, -dz); p.g.rotation.y += Math.atan2(Math.sin(p.faceYaw - p.g.rotation.y), Math.cos(p.faceYaw - p.g.rotation.y)) * Math.min(1, dt * 9);
    p.phase = (p.phase + speed * dt / 2.9) % 1; p.amp += ((speed ? 1 : 0) - p.amp) * Math.min(1, dt * 8); p.flinch = Math.max(0, (p.flinch || 0) - dt * 1.5);
    pose(p.fig, { phase: p.phase, amp: p.amp, run: speed > 3, sit: p.seated || p.wheelchair, t: performance.now() / 1000 + p.voice });
  }

  return {
    people,
    // the person the player could talk to right now
    near(pos, level) {
      let best = null, bd = 2.1;
      for (const p of people) { if (p.level !== level || !p.g.parent.visible) continue; const d = Math.hypot(p.g.position.x - (pos.x - ox), p.g.position.z - (pos.z - oz)); if (d < bd) { bd = d; best = p; } }
      return best;
    },
    // their answer to a topic: opener for today's mood + a line for this role and topic + sometimes a tag
    reply(p, topic, ctx) {
      if (topic === 'pingpong' && p.grudge > 0) topic = 'pingpongNo';
      if (topic === 'sorry') { p.grudge = Math.max(0, (p.grudge || 0) - 1); if (p.grudge > 0) topic = 'sorryNot'; } // some people need to hear it twice
      const m = MOOD[p.mood], plain = ['bye', 'hi', 'done', 'sorry', 'sorryNot', 'grudge', 'hit', 'bonk', 'woken', 'myRoom', 'pingpong', 'pingpongNo', 'warm', 'cold', 'swapped'].includes(topic);
      let pool = lines(p, topic), key = topic;
      if (topic === 'bye' && ctx.said) { const wished = WISH.test(ctx.said), fit = pool.filter(l => YOU_TOO.test(l) === wished); if (fit.length) { pool = fit; key = wished ? 'bye+' : 'bye-'; } }
      const core = bag(p, key, pool);
      if (p.role !== 'guard' && p.role !== 'staff' && p.role !== 'rla' && p.role !== 'prof') return fill(core + (!plain && p.role !== 'peer' && p.role !== 'maker' && Math.random() < 0.2 ? pick(m.tag) : ''), p, ctx); // they speak for themselves
      return fill(plain ? core : pick(m.open) + core + (Math.random() < 0.35 ? pick(m.tag) : ''), p, ctx);
    },
    greeting(p, ctx) { return this.reply(p, p.woken > 0 ? 'woken' : ctx.carrying && p.role !== 'staff' ? 'carrying' : p.grudge > 0 ? 'grudge' : this.sawSwap?.(p) ? 'swapped' : p.resident && ctx.room === p.room ? 'myRoom' : (ctx.rep ?? this.repOf?.(p) ?? 0) >= 3 ? 'warm' : (ctx.rep ?? this.repOf?.(p) ?? 0) <= -3 ? 'cold' : 'hi', ctx); }, // and how they greet you at all depends on what their kind think of you (life.js keeps that) // someone you just woke says so first; someone whose room you are standing in says that
    // what the player may say next: topics that fit this person and this moment, minus the ones already used
    options(p, ctx, used) {
      const casual = p.role === 'peer' || p.role === 'maker', ask = t => (casual && PEER_ASK[t]) || ASK[t];
      const topics = ['how', p.role === 'prof' || p.role === 'peer' || p.role === 'maker' ? 'class' : 'where', 'ninth', 'mattress', 'food', 'advice', 'secret'];
      if (p.role === 'director') topics.unshift('budget', 'event');
      if (ctx.carrying) topics.unshift('carrying');
      if (ctx.windows > 0 && p.role !== 'prof') topics.unshift('glass');
      if (ctx.night) topics.push('late');
      if (ctx.room === 'Entertainment room' && p.level === -3 && !p.seated && !p.wheelchair) topics.unshift('pingpong'); // by the table, you can ask for a game
      if (p.resident && ctx.room === p.room) topics.unshift('room', 'roommate'); // in their room there is their room to talk about
      if (p.grudge > 0) topics.unshift('sorry');
      const fresh = topics.filter(t => !used.has(t)), first = fresh.filter(t => ['sorry', 'pingpong', 'room', 'roommate', 'carrying', 'glass', 'budget', 'event'].includes(t)).slice(0, 3), rest = shuffle(fresh.filter(t => !first.includes(t)));
      return [...first, ...rest].slice(0, 3).concat('bye').map(topic => ({ topic, text: fill(pick(topic === 'sorry' && p.sorryFor === 'mattress' ? MATTRESS_SORRY : topic === 'sorry' && p.ran ? RAN_SORRY : ask(topic)), p, ctx) })); // you apologise for what you actually did
    },
    pool: (p, topic) => lines(p, topic),
    roll, // (re)decide who is home, asleep or out, for a given hour
    bringHome(p) { settle(p, 'home'); p.pinned = true; }, // someone waiting in their room for you (a pizza is coming) stays there
    // get someone out of bed: they stand beside it, and for a few seconds the first thing they say is about being woken
    wake(p) { if (!p.asleep) return; settle(p, 'home'); p.woken = 8; },
    // a mattress has just been taken off this bed. If someone was asleep on it, they are not any more, and they mind.
    bedTaken(bed) { const p = bed.sleeper; if (!p) return null; this.wake(p); p.woken = 0; p.grudge = Math.max(p.grudge || 0, 1); p.sorryFor = 'mattress'; p.ran = false; p.flinch = 1; return { p, line: this.say(p, 'mattressGone') }; },
    // the friendly thing: a fist bump between students, a wave to anyone else. Someone you hit leaves you hanging.
    greet(p, ctx = {}, from = null) {
      const student = p.role === 'peer' || p.role === 'maker', view = ctx.rep ?? this.repOf?.(p) ?? 0;
      const kind = p.grudge > 0 && !(student && view >= 3) ? 'left' : student && view <= -3 ? 'left' : student ? 'bump' : 'wave'; // students who like you never leave you hanging; students who have had enough always do
      if (from) this.face(p, from); if (kind !== 'left') p.greet = 1; p.greetWave = kind === 'wave';
      return { kind, line: this.say(p, kind === 'left' ? 'leftHanging' : kind, ctx) };
    },
    say: (p, topic, ctx = {}) => fill(bag(p, topic, lines(p, topic)), p, { day: 'day', time: '', windows: 0, ...ctx }), // one line on a topic, outside a conversation
    // Walk over to the player (2.2 m/s, around what is in the way, never through it). Resolves true on arrival, false if
    // it takes more than 4 s, the player leaves the floor, or this is someone who stays where they are (the guard at the desk).
    // `via`: places to pass through on the way (along a corridor, outside a doorway and then inside it), in the building's
    // own coordinates, for someone who has to come round a wall. They get as long as the walk needs.
    approach(p, pos, via = []) {
      if (p.seated || p.wheelchair) return Promise.resolve(false);
      const pts = via.map(([x, z]) => ({ x: x + ox, z: z + oz })); let len = 0, ax = p.g.position.x + ox, az = p.g.position.z + oz; for (const q of [...pts, pos]) { len += Math.hypot(q.x - ax, q.z - az); ax = q.x; az = q.z; }
      return new Promise(res => { called(p); p.busy = { kind: 'approach', pos, t: 0, res, via: pts, all: pts.slice(), limit: Math.max(4, len / 2.2 + 2) }; });
    },
    // Run after the player for 8 s. Resolves 'caught' within arm's reach, 'lost' on time or when the player leaves the floor.
    chase(p, pos) { return new Promise(res => { called(p); p.busy = { kind: p.seated || p.wheelchair ? 'shout' : 'chase', pos, t: 0, res }; }); },
    // the person a swing would land on: close, on this floor, and roughly ahead
    // the person you have walked straight up to: the nearest one within reach who is in front of you (someone nearer but behind you, or asleep through a wall, does not count)
    ahead(pos, fwd, level) {
      let best = null, bd = 1.3;
      for (const p of people) { if (p.level !== level || !p.g.parent.visible) continue; const dx = p.g.position.x - (pos.x - ox), dz = p.g.position.z - (pos.z - oz), d = Math.hypot(dx, dz); if (d < bd && (d < 0.5 || (dx * fwd.x + dz * fwd.z) / d > 0.3)) { bd = d; best = p; } }
      return best;
    },
    target(pos, fwd, level) {
      let best = null, bd = 1.5;
      for (const p of people) { if (p.level !== level || p.wheelchair || p.asleep || !p.g.parent.visible) continue; const dx = p.g.position.x - (pos.x - ox), dz = p.g.position.z - (pos.z - oz), d = Math.hypot(dx, dz); if (d < bd && (d < 0.7 || (dx * fwd.x + dz * fwd.z) / d > 0.25)) { bd = d; best = p; } }
      return best;
    },
    // Hit them. They flinch, step back if there is room, remember it, and say something. With a mattress it is a bonk:
    // funny, and forgiven on the spot. `from` is where the swing came from.
    hit(p, ctx = {}, from = null) {
      const bonk = !!ctx.carrying, topic = bonk ? 'bonk' : 'hit';
      if (!bonk) { p.grudge = Math.max(p.grudge || 0, ['guard', 'director', 'prof'].includes(p.role) ? 2 : 1); p.ran = false; p.sorryFor = null; }
      p.flinch = 1; p.away = 2.5;
      if (from) { this.face(p, from); const dx = p.g.position.x - (from.x - ox), dz = p.g.position.z - (from.z - oz), d = Math.hypot(dx, dz) || 1; if (!p.seated && !p.wheelchair) { p.shove = { x: dx / d, z: dz / d, left: bonk ? 0.25 : 0.5 }; p.off = true; p.stuck = 0; } } // off their spot: they find their own way back, around the walls
      return fill(bag(p, topic, lines(p, topic)), p, { day: 'day', time: '', windows: 0, ...ctx });
    },
    // who saw it: is anyone else within 12 m on this floor, and which of them (if any) can do something about it
    witnesses(p, pos, level) {
      let any = false, authority = null, bd = 1e9;
      for (const q of people) { if (q === p || q.level !== level || q.asleep) continue; const d = Math.hypot(q.g.position.x - (pos.x - ox), q.g.position.z - (pos.z - oz)); if (d > 12) continue; any = true; if (['guard', 'rla', 'director'].includes(q.role) && d < bd) { bd = d; authority = q; } }
      if (!authority && p && ['guard', 'rla', 'director'].includes(p.role)) authority = p; // hit the authority and they deal with it themselves
      return { any, authority };
    },
    face(p, pos) { p.faceYaw = Math.atan2(-(pos.x - ox - p.g.position.x), -(pos.z - oz - p.g.position.z)); },
    // keep the player from walking through anyone on this level
    // People are in your way, never a wall. Lean on someone for most of a second (a corridor they have stopped in, a
    // doorway, the only way out of a corner) and they step aside if there is room; and room or not, you get past them.
    collide(pos, level) {
      const now = performance.now();
      for (const p of people) { if (p.level !== level || p.asleep || p.flying || now < (p.ghost || 0)) continue; const dx = pos.x - ox - p.g.position.x, dz = pos.z - oz - p.g.position.z, d = Math.hypot(dx, dz), r = p.wheelchair ? 0.75 : 0.62;
        if (d < r && d > 1e-4) {
          pos.x += dx / d * (r - d); pos.z += dz / d * (r - d);
          if (r - d > 0.004) { if (now - (p.pressAt || 0) > 300) p.press0 = now; p.pressAt = now; // (pushing, not just standing beside them)
            if (now - p.press0 > 650) { p.ghost = now + 1800; p.press0 = now; if (!p.seated && !p.wheelchair && !p.busy && !p.talking) { const side = (p.sideFlip = !p.sideFlip) ? 1 : -1; p.shove = { x: -dx / d * 0.5 - dz / d * side * 0.85, z: -dz / d * 0.5 + dx / d * side * 0.85, left: 0.7 }; p.off = true; p.stuck = 0; p.away = 1.8; } } }
        } }
    },
    // The player is being walked somewhere (see player.js, st.auto). Anyone standing on the way there, or on the spot itself, moves off it.
    makeWay(pos, to, level) {
      const ax = pos.x - ox, az = pos.z - oz, bx = to.x - ox - ax, bz = to.z - oz - az, len2 = bx * bx + bz * bz || 1e-6;
      for (const p of people) { if (p.level !== level || p.asleep || p.flying || p.seated || p.wheelchair || p.busy || p.shove) continue;
        const px = p.g.position.x - ax, pz = p.g.position.z - az, t = Math.max(0, Math.min(1, (px * bx + pz * bz) / len2)), qx = px - bx * t, qz = pz - bz * t, d = Math.hypot(qx, qz); if (d > 0.8) continue;
        const L = Math.sqrt(len2), side = d > 0.05 ? 0 : (p.sideFlip = !p.sideFlip) ? 1 : -1, nx = side ? -bz / L * side : qx / d, nz = side ? bx / L * side : qz / d; // straight out of the line of the walk; dead on it, to one side
        p.shove = { x: nx, z: nz, left: 0.95 - d }; p.off = true; p.stuck = 0; p.away = 2.2; }
    },
    update(dt, pos, level, state = 'free') { // state: is the player 'free', 'busy' (in a panel, a conversation, the elevator) or 'gone' (title screen)
      const t = performance.now() / 1000;
      if ((rollIn -= dt) <= 0) { rollIn = 40; roll(clock.hour, level); }
      for (const p of people) {
        if (p.out || p.flying) continue; // (flying: out of a ninth-floor window, and for the moment not this module's to move)
        if (p.woken > 0) p.woken -= dt;
        if (p.asleep) { // in bed: breathing, and their name over the pillow when you are close
          if (!p.bed.m) { settle(p, 'home'); continue; }
          if (p.g.parent.visible) { pose(p.fig, { phase: 0, amp: 0, t: performance.now() / 1000 + p.voice }); p.fig.group.rotation.x = -Math.PI / 2; const d = Math.hypot(p.bed.x - (pos.x - ox), p.bed.z - (pos.z - oz)); if (d < 5 && p.level === level) { if (!p.tag) { p.tag = nameTag(p.name); p.g.add(p.tag); } p.tag.position.set(0, 0.75, -0.9); p.tag.visible = true; } else if (p.tag) p.tag.visible = false; }
          continue;
        }
        if (p.busy) { drive(p, dt, level, state); continue; } // coming over, or coming after you: this goes on whether or not their floor is being drawn
        if (!p.g.parent.visible) { if (p.off) { p.g.position.x = p.home[0]; p.g.position.z = p.home[1]; p.off = false; p.back = null; p.stuck = 0; } continue; }
        const dist = Math.hypot(p.g.position.x - (pos.x - ox), p.g.position.z - (pos.z - oz)), close = p.level === level && dist < 2.3;
        let speed = 0;
        if (p.shove) { // knocked back half a step, and never into anything: the wall test is the player's own
          const step = Math.min(p.shove.left, dt * 3.2), nx = p.g.position.x + p.shove.x * step, nz = p.g.position.z + p.shove.z * step;
          probe.x = nx + ox; probe.y = interior.Y(p.level); probe.z = nz + oz; interior.collide(probe, 0.34);
          if (Math.hypot(probe.x - nx - ox, probe.z - nz - oz) > 0.004) p.shove = null;
          else { p.g.position.x = nx; p.g.position.z = nz; if ((p.shove.left -= step) <= 1e-4) p.shove = null; }
        }
        p.away = Math.max(0, (p.away || 0) - dt);
        if (dist < 6.5 && p.level === level && !p.talking) { if (!p.tag) { p.tag = nameTag(p.name); p.tag.position.y = p.seated || p.wheelchair ? 1.72 : 2.02; p.g.add(p.tag); } p.tag.visible = true; } else if (p.tag) p.tag.visible = false; // who this is, once you are close enough to care
        p.greet = Math.max(0, (p.greet || 0) - dt * 1.3);
        const wary = close && p.grudge > 0 && !p.talking ? 0.4 : 0; p.flinch = Math.max(wary, (p.flinch || 0) - dt * 1.5); // hands stay half up around someone who hit them
        if (p.off && !p.talking && !p.shove && !p.away && !close) { // somewhere they went after you: walk back (out by the doorways they came in by, and around the walls), or simply be back once nobody is looking
          const via = p.back && p.back.length ? p.back[0] : null, dx = (via ? via.x - ox : p.home[0]) - p.g.position.x, dz = (via ? via.z - oz : p.home[1]) - p.g.position.z, d = Math.hypot(dx, dz);
          if ((!via && d < 0.08) || p.level !== level || dist > 14) { p.g.position.x = p.home[0]; p.g.position.z = p.home[1]; p.off = false; p.back = null; p.stuck = 0; p.faceYaw = p.yaw; }
          else if (via && d < 0.45) p.back.shift(); // through that doorway: on to the next
          else if (p.stuck > 1.5) p.faceYaw = Math.atan2(-dx, -dz); // a wall in the way and no way round it: they wait there, not walk into it for ever, and are home once you have gone
          else { const x0 = p.g.position.x, z0 = p.g.position.z, len = Math.min(d, 1.3 * dt); speed = 1.3; step(p, dx / d, dz / d, len); p.faceYaw = Math.atan2(-dx, -dz); p.stuck = Math.hypot(p.g.position.x - x0, p.g.position.z - z0) < len * 0.02 ? (p.stuck || 0) + dt : 0; } // (sliding along a wall towards its end, however slowly, is not stuck)
        } else
        if (p.beat && !p.talking && !close) { // walk the beat, pausing at each end
          if (p.wait > 0) p.wait -= dt;
          else {
            const goal = p.to ? p.beat : p.home, dx = goal[0] - p.g.position.x, dz = goal[1] - p.g.position.z, d = Math.hypot(dx, dz);
            if (d < 0.08) { p.to = 1 - p.to; p.wait = 2 + Math.random() * 5; }
            else { // walk it, and walk around anyone standing in the way, the side people do
              let ux = dx / d, uz = dz / d;
              for (const q of people) { if (q === p || q.level !== p.level) continue; const qx = q.g.position.x - p.g.position.x, qz = q.g.position.z - p.g.position.z, qd = Math.hypot(qx, qz); if (qd < 1.15 && qd > 1e-3 && (qx * ux + qz * uz) / qd > 0.2) { const k = 1.1 * (1.15 - qd) / 1.15 + 0.35; ux += -uz * k; uz += (dx / d) * k; const n = Math.hypot(ux, uz); ux /= n; uz /= n; break; } }
              speed = 1.15; step(p, ux, uz, Math.min(d, speed * dt)); p.faceYaw = Math.atan2(-ux, -uz);
            }
          }
        } else if (close && !p.seated) this.face(p, pos); // look at whoever walks up
        if (p.beat && !p.talking) for (const q of people) { // and nobody who walks ends up standing inside somebody else
          if (q === p || q.level !== p.level) continue; let qx = p.g.position.x - q.g.position.x, qz = p.g.position.z - q.g.position.z, qd = Math.hypot(qx, qz);
          if (qd >= 0.62) continue; if (qd < 1e-3) { qx = Math.cos(p.voice); qz = Math.sin(p.voice); qd = 1; }
          step(p, qx / qd, qz / qd, Math.min(0.62 - (qd === 1 ? 0 : qd), dt * 1.6) * (q.beat ? 0.5 : 1));
        }
        p.g.rotation.y += Math.atan2(Math.sin(p.faceYaw - p.g.rotation.y), Math.cos(p.faceYaw - p.g.rotation.y)) * Math.min(1, dt * (p.wheelchair ? 2.5 : 6));
        p.phase = (p.phase + speed * dt / 2.9) % 1; p.amp += ((speed ? 0.75 : 0) - p.amp) * Math.min(1, dt * 8);
        if (p.swing > 0) p.swing = Math.max(0, p.swing - dt * 3.2);
        pose(p.fig, { phase: p.phase, amp: p.amp, sit: p.seated || p.wheelchair, talk: p.talking && !p.playing, punch: p.swing || 0, flinch: p.flinch, greet: p.greet, wave: p.greetWave, t: t + p.voice });
      }
    },
  };
}
