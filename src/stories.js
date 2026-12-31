// Everyone he can meet. A stage is a list: strings are spoken lines; {ask:[...]} is a choice;
// {know}, {give}, {set} change the world. `when` gates a stage, `skip` passes over it if the moment has gone.
export const GEAR = {
  letter: ["Margaret's letter", 'The third hit lands harder and breaks chains.'],
  pen: ["Daniel's red pen", 'Every swing reaches further.'],
  candle: ["Sofia's candle", 'Peace of mind drains half as fast in a fight.'],
};
const f = (k) => (F) => F.has(k), no = (k) => (F) => !F.has(k);

export const PEOPLE = {
  margaret: { name: 'Margaret', at: ['house'], color: '#8b5a7a', pitch: 330, look: { skin: '#edc4a8', hair: '#d9d5cf', hairStyle: 'bun', top: '#8b5a7a', bottom: '#5b4a50', dress: 1, glasses: '#7d5240', shoes: '#5b4a50', scale: .94 }, idle: ['Thirty-one years I taught, and I still can\'t start a phone call.', 'Mind the rug, dear. It has opinions.'],
    stages: [
      { lines: ["Oh! Come in, come in. I've been standing here holding the phone for an hour.", "My son, Ethan. We argued at Thanksgiving. Over the stuffing. And then not over the stuffing.", { ask: [["What was it really about?", ["I told him he'd wasted his degree. Thirty-one years teaching children to be kind, and I said that at my own table."], 'm:asked'], ["You could just call him.", ["I could. Every day I could. And every day it's one day heavier."], 'm:call']] }, "It feels like chains, wound round and round. But they're only as strong as the last link. Finish the swing and they break.", "Here. A letter I never posted. Keep it. It might help you finish things too.", { know: 'guilt' }, { give: 'letter' }] },
      { when: no('beat:guilt'), skip: true, lines: ["You again! Good. I need a second opinion and the cat is no use.", { ask: [["Ring him. Tonight.", ["Tonight. Yes. When it feels a little lighter."], 'ethan:call'], ["Write him something short.", ["Short. I marked essays for thirty-one years. I can do short."], 'ethan:write']] }, "There's something heavy standing just out of sight, isn't there? I think you can get closer to it than I can."] },
      { when: f('beat:guilt'), lines: ["I slept last night. All the way through. I woke up and the phone was just a phone.", (F) => F.has('ethan:write') ? "So I wrote to him. Two lines. He sent back three pages and a drawing of the dog." : "So I rang him. He picked up before it finished the first ring.", "He'd been holding his phone too, the daft boy. All that time.", { ask: [["What did you say?", ["I said I was sorry. He said, 'Mom, I know.' And then we talked about soup for forty minutes."]], ["I'm glad.", ["So am I, dear. So am I."]]] }] },
      { lines: ["Ethan's coming on Sunday. He insists on making the stuffing.", "It will be terrible. I'm going to have two helpings."] },
    ] },
  daniel: { name: 'Daniel', at: ['office', 'school'], color: '#355766', pitch: 165, look: { skin: '#c98f68', hair: '#2e2420', top: '#e8e4d8', bottom: '#3d4654', tie: '#b0383a', glasses: '#2e2420', shoes: '#2e2420' }, idle: ['Quarter to nine. It has been quarter to nine for a while now.', 'If anyone asks, I was never at this desk.'],
    stages: [
      { lines: ["Sorry, can't stop. If I stop, it notices.", "This stack was half the size on Monday. I finish one thing and it pulls in two more.", "Ellie's school play is Thursday. She's the moon. I've missed the last two.", { ask: [["What happens if you leave it?", ["I don't know. I've honestly never found out."], 'd:leave'], ["What was the last one she did?", ["A tree. She sent me a photo. I looked at it in a meeting."], 'd:tree']] }, "You know what I've noticed? It's wide open while it's grabbing for more. That's the moment. Hit it then.", "Take my red pen. I cross things out with it. It reaches further than you'd think.", { know: 'pile' }, { give: 'pen' }] },
      { when: no('beat:pile'), skip: true, lines: ["Still here. Both of us, I suppose.", { ask: [["Tell them no. One word.", ["No. No. Huh. It's shorter than I remembered."], 'dan:no'], ["Go to the rehearsal, at least.", ["The rehearsal. That's on Wednesday. I could be ill on Wednesday."], 'dan:rehearsal']] }, "If you ever see that pile somewhere else, somewhere darker, don't let it feed."] },
      { when: f('beat:pile'), lines: ["Look at this desk. That's wood. I had forgotten it was wood.", (F) => F.has('dan:rehearsal') ? "I went to the rehearsal. She forgot her line, saw me, and remembered it." : "I said no to the Henderson report. Nothing happened. Nobody died. Henderson said 'fair enough'.", "Thursday, front row. I've bought flowers. Do you give a moon flowers?", { ask: [["Always give a moon flowers.", ["White ones. Good. I got white ones."]], ["Just be there. That's the flowers.", ["Yes. Yes, all right. I'll still bring them, though."]]] }] },
      { lines: ["She waved at me. In the middle of the play. The moon waved.", "I'm going to be insufferable about this for years."] },
    ] },
  luca: { name: 'Luca', at: ['cafe'], color: '#a8622f', pitch: 145, look: { skin: '#dba27c', hair: '#6d655f', hairStyle: 'bald', beard: '#6d655f', top: '#f4ead6', bottom: '#3a3533', apron: '#3f6f66', shoes: '#2e2420', belly: .03 }, idle: ['Coffee? Always coffee.', 'The third table wobbles. Sofia said it had character.'],
    stages: [
      { lines: ["Sit, sit. The coffee is good. The room is, well. You can hear the room.", "My wife, Sofia, she used to sing while she wiped the tables. Since the spring I keep the lights low. To save money, I say.", { ask: [["What did she sing?", ["Something old. Always the wrong words. I corrected her for thirty years. What an idiot."], 'l:song'], ["It feels quiet in here.", ["It has a hole in it, my friend. Exactly the size of her."], 'l:quiet']] }, "Some nights a thing stands in the doorway and drinks the light. But once I lit her candle, and it stepped back.", "It can't bear being looked at. So take the candle, and look at it.", { know: 'hollow' }, { give: 'candle' }] },
      { when: no('beat:hollow'), skip: true, lines: ["Ah, you came back. People mostly don't, when it's this quiet.", { ask: [["Put her song on. Loud.", ["Loud? The neighbours will... Yes. Loud. Let them."], 'luca:song'], ["Ask people in, one evening.", ["An evening. With chairs, and people on them. I remember those."], 'luca:evening']] }, "First that thing in the doorway has to go. I can't sing with it listening."] },
      { when: f('beat:hollow'), lines: ["You see the lights? All of them! The electric bill will be a tragedy.", (F) => F.has('luca:evening') ? "Friday we had eleven people. Eleven! Somebody broke a cup. It was wonderful." : "I played her song. Then I sang it. With the wrong words, the way she did.", "I still miss her. But now I miss her with the lights on.", { ask: [["What are the wrong words?", ["Ha! Something about a donkey. It was never about a donkey."]], ["I'll have that coffee now.", ["On the house. Everything you drink here, on the house, until I die."]]] }] },
      { lines: ["I hired a boy to wipe the tables. He whistles. Badly.", "I have not corrected him once."] },
    ] },
  maya: { name: 'Maya', at: ['school'], color: '#a8433a', pitch: 290, look: { skin: '#8a5a3c', hair: '#221a18', hairStyle: 'curly', top: '#e0b052', bottom: '#4e7f8c', shoes: '#a8433a', scarf: '#4e7f8c' }, idle: ['If you find a cardboard star, it is ours.', 'Three days to curtain. Nobody panic. I am panicking for all of us.'],
    stages: [
      { lines: ["Careful, the paint on that hill is still wet.", "We open on Thursday. I have nine sheep, one narrator with a cold, and a moon who keeps checking the door for her dad.", { ask: [["Is her dad coming?", ["Daniel? He says so every time. She saves him a seat every time."], 'maya:dad'], ["Can I help?", ["Can you be a hill? No? Then clap loudly. That's most of it."], 'maya:clap']] }] },
      { when: f('beat:pile'), lines: ["He came! Front row, forty minutes early, holding the biggest flowers I've ever seen.", "The moon glowed. I swear we didn't light her any differently."] },
      { lines: ["Next term it's a musical. There are going to be eleven frogs.", "I'd run, if I were you."] },
    ] },
  june: { name: 'June', at: ['library'], color: '#4f7a5a', pitch: 270, look: { skin: '#f0cdb0', hair: '#b5552f', hairStyle: 'long', top: '#4f7a5a', bottom: '#7d5240', glasses: '#c99a4e', shoes: '#5b3d2e', collar: '#f4ead6' }, idle: ['Shh. Not you. The radiator.', 'The good chair is the one by the lamp.'],
    stages: [
      { lines: ["Welcome in. Whisper if you like. I never do.", "Someone just returned a book that was due in 1987. No note. Only a pressed daisy at page ninety.", { ask: [["What's on page ninety?", ["The part where she decides to go back. I read it four times."], 'june:page'], ["What's the fine?", ["About the price of a small car. I've waived it."], 'june:fine']] }] },
      { lines: ["The daisy person came in! An old gentleman. Very tall, very embarrassed.", "He'd borrowed it to impress a girl who worked at this desk. She'd moved before he finished it.", { ask: [["Do you know where she is?", ["It was my mother. She lives six streets away. I gave him the bus times."], 'june:mother'], ["That's a long loan.", ["Some people need longer. We don't really mind."]]] }] },
      { lines: ["They've started a book club, him and Mum. Two members. They're on page ninety again.", "I've put your name on a library card, by the way. No due dates."] },
    ] },
  amelie: { name: 'Amélie', at: ['bakery'], color: '#b5657a', pitch: 310, look: { skin: '#f2cfb8', hair: '#8a5a2f', hairStyle: 'pony', top: '#e3a6b0', bottom: '#f4ead6', apron: '#fffaf0', hat: 'chef', shoes: '#a8433a' }, idle: ['Try the crooked ones. They know they have to be better.', 'Flour in the hair again? No, leave it. It is the uniform.'],
    stages: [
      { lines: ["You! You have an honest face. Taste this and don't be polite.", { ask: [["It's good. Something's missing.", ["Yes! Thank you! Everyone else says 'lovely' and I want to scream."], 'amelie:honest'], ["Lovely.", ["Hm. That's what they all say. That's how I know it's wrong."], 'amelie:lovely']] }, "It's my grandmother's bun. She left me the recipe, but one line just says 'and then the usual'."] },
      { lines: ["Orange peel! 'The usual' was orange peel!", "I found her old apron, and it was in the pocket. Dried up like a little moon. I cried on the dough. It needed salt anyway."] },
      { lines: ["We sell out by nine now. I had to hire my brother. He eats the profits.", "I named the bun after you. Well, I named it 'The Man Who Walks Past'. It's doing very well."] },
    ] },
  walter: { name: 'Walter', at: ['park'], sits: 1, color: '#50606b', pitch: 130, look: { skin: '#e8bfa0', hair: '#e8e4da', hairStyle: 'bald', beard: '#e8e4da', top: '#50606b', bottom: '#7d6a52', hat: 'cap', hatCol: '#7d5240', shoes: '#4a3630' }, idle: ['Bishop to nowhere. He always falls for it.', 'The ducks are winning.'],
    stages: [
      { lines: ["Don't mind me. I'm losing a chess game to a man who isn't here.", "Henrik and I play one move a day. He's in Gothenburg. He posts me his moves on a card.", "Nothing for two weeks, though.", { ask: [["Maybe it's just the post.", ["Maybe. Oskar's a good postman, but he does stop for every dog."], 'walter:post'], ["You could write first.", ["It isn't my turn! Although. Well. I suppose we are both eighty."], 'walter:first']] }] },
      { lines: ["A card! Henrik had his knee done. He's been winning against the nurses.", (F) => F.has('walter:first') ? "He says mine arrived the day he came home. Good timing, for once in my life." : "He says he's sorry for the wait, and that my queen is in terrible trouble. It is."] },
      { lines: ["He's coming in June. In person. We'll finish a whole game in one afternoon.", "I don't know what we'll do with the rest of the summer."] },
    ] },
  nora: { name: 'Nora', at: ['road', 'park'], color: '#7a5aa0', pitch: 300, look: { skin: '#d9a27e', hair: '#3a5a8a', hairStyle: 'short', top: '#7a5aa0', bottom: '#2f3a4a', shoes: '#e0b052', bag: '#7d5240', scarf: '#e0b052' }, idle: ['Da, da, daa, da. No. Nearly.', 'Do you ever hear a song coming from the other side of the road?'],
    stages: [
      { lines: ["Hold on. Walk again. No, just like you were.", "There! There's a tune in how you walk. I've been trying to write it down for weeks.", { ask: [["What does it sound like?", ["On this side, piano. But when you drift over there, it goes all drums and teeth. Same notes, though."], 'nora:same'], ["I don't hear anything.", ["You wouldn't. You're the one playing it."], 'nora:playing']] }] },
      { lines: ["I worked it out. I kept writing two songs, a kind one and an angry one, and neither would end.", "It's one song. It only sounds finished if you play both halves.", { ask: [["Will you play it for people?", ["Friday, at Luca's, if he ever turns the lights up."], 'nora:luca'], ["I know the feeling.", ["Yes. I rather thought you might."]]] }] },
      { lines: ["I played it. Somebody in the back hummed along, and nobody has ever heard it before.", "Come by any time. It's yours, really."] },
    ] },
  oskar: { name: 'Oskar', at: ['road'], color: '#c0503a', pitch: 180, look: { skin: '#f0c8a8', hair: '#c99a4e', top: '#d23c34', bottom: '#355766', hat: 'cap', hatCol: '#d23c34', bag: '#a8703f', shoes: '#2e2420', short: 1, beard: '#c99a4e' }, idle: ['Neither rain nor snow. Dogs, though. Dogs I stop for.', 'Nothing for you today. That can be good news.'],
    stages: [
      { lines: ["Morning! Or afternoon. I lost track at the third dog.", "You learn a street by its letters. That house there, the lady comes to the gate every day and asks if there's one from Ethan.", { ask: [["What do you tell her?", ["'Not today, Margaret.' I've started to hate the word today."], 'oskar:today'], ["You notice a lot.", ["It's mostly walking and noticing, this job. Yours too, by the look of it."]]] }] },
      { when: f('beat:guilt'), lines: ["Guess who got a letter? From Ethan! I ran. I never run.", "She read it on the step, and then she hugged me and got jam on the uniform. Look. Jam."] },
      { lines: ["I've been given a new route. I turned it down.", "I want to see how everything turns out."] },
    ] },
  priya: { name: 'Priya', at: ['road', 'park', 'cafe'], color: '#3f8f9a', pitch: 260, look: { skin: '#a86f4a', hair: '#1f1a1c', hairStyle: 'pony', top: '#7fc0c4', bottom: '#7fc0c4', shoes: '#fffaf0', collar: '#fffaf0' }, idle: ['Water. Food. Sleep. In that order. I am not joking.', 'Night shift tomorrow. Tonight I am a person.'],
    stages: [
      { lines: ["Twelve hours on the ward. I'm walking home the long way so it stays out here and not in my kitchen.", { ask: [["Does that work?", ["If I actually look at it. If I just walk faster, it's waiting on the doorstep."], 'priya:look'], ["You should rest.", ["Listen to him! And when did you last sit down?"], 'priya:rest']] }, "Free advice, from a nurse. Leaving a thing alone isn't the same as resting. Deal with it, then rest. Both."] },
      { lines: ["You've got more colour today. Whatever you're doing, over wherever you go, keep doing it.", "But come back in between. That part's not optional."] },
      { lines: ["I've started sitting on that bench after work. Ten minutes. Nothing happens. It's marvellous."] },
    ] },
  sam: { name: 'Sam', at: ['road', 'park', 'school'], color: '#4e7f8c', pitch: 420, look: { skin: '#f0c4a0', hair: '#8a5a2f', hairStyle: 'short', top: '#e8c15a', bottom: '#4e7f8c', hat: 'beanie', hatCol: '#d9483b', shoes: '#d9483b', scale: .7 }, idle: ['Biscuit can open doors. Nobody believes me.', 'I am faster than you. I checked.'],
    stages: [
      { lines: ["Have you seen a cat? He's orange, he's called Biscuit, and he's very rude.", { ask: [["When did you last see him?", ["Tuesday. He looked at me like he had plans."], 'sam:tuesday'], ["Have you tried the bakery?", ["The bakery! He loves crimes AND butter!"], 'sam:bakery']] }] },
      { lines: ["I found Biscuit! He's been living behind the bakery oven. He's huge now.", "Amélie says he works there. He has a little hat."] },
      { lines: ["Biscuit comes home at weekends. We have joint custody.", "Do you want to see him run? He won't. But do you want to?"] },
    ] },
  tomas: { name: 'Tomás', at: ['park', 'road'], color: '#6b8a3f', pitch: 155, look: { skin: '#b5794f', hair: '#3a2c24', top: '#6b8a3f', bottom: '#7d6a52', hat: 'straw', hatCol: '#e6cf94', shoes: '#5b3d2e', beard: '#3a2c24', vest: '#8a6244' }, idle: ['Slow is a kind of fast. Ask any tree.', 'Do not step on the... thank you.'],
    stages: [
      { lines: ["Shh. I'm negotiating with this pear tree. Nine years, not one pear.", { ask: [["Why not plant another?", ["Because it knows I'm watching now. We're both too proud to stop."], 'tomas:proud'], ["What do you say to it?", ["Today I told it about my knee. Yesterday, football."], 'tomas:talk']] }] },
      { lines: ["Come here, come here. Look. There. That's a flower.", "One. Nine years, and one flower. I've told everyone. I rang my cousin in Porto."] },
      { lines: ["A pear! It's the size of a thumb and it tastes like a wet door.", "Best pear of my life."] },
    ] },
};

// An endless supply of strangers for the stretches between.
const NAMES = ['Ingrid', 'Theo', 'Clara', 'Marcus', 'Elena', 'Jonas', 'Ruth', 'Felix', 'Hannah', 'Pete', 'Sylvie', 'Owen', 'Marta', 'Lars', 'Grace', 'Dominic', 'Freya', 'Hugo', 'Anya', 'Colin', 'Beatrix', 'Emil', 'Rosa', 'Graham'];
const TALK = [
  [["I've walked past my own front door twice. I'm not ready to go in yet."], ["Bad day?", "Long day. There's a difference. I'm deciding which."], ["Walk with me a bit.", "To the corner, then. Corners help."]],
  [["My neighbour and I both sweep the same bit of pavement. Eleven years. We've never discussed it."], ["Maybe say hello.", "Steady on. Perhaps at Christmas."], ["That sounds like friendship.", "Do you know, I think it might be."]],
  [["I baked a cake for a party, and it turns out the party was last week."], ["So have the party now.", "With whom? Oh. With you? All right. Mind the candles."], ["Freeze it.", "Practical. Sad, but practical."]],
  [["You're the fellow who's always walking. We've got a bet on where you're going."], ["Home, I think.", "Ha! That's a fiver to my sister."], ["I haven't decided.", "Nobody bet on that. I'll have to reopen the book."]],
  [["I'm learning the trumpet. I'm telling people in person, so they hear it from me first."], ["Good for you.", "Say that again on Sunday morning at eight."], ["Which street?", "Every street, friend. It carries."]],
  [["My daughter moved to Lisbon. She sends me photos of her breakfast. I've started sending mine."], ["What did you have today?", "Toast. But I put a fig on it, for the camera."], ["You must miss her.", "Every breakfast. It's gone a bit easier since the figs."]],
  [["I got the job! I've told four strangers and a dog. You're the fifth."], ["Congratulations!", "Thank you! I'm going to be sick! Thank you!"], ["What did the dog say?", "He was very supportive, actually."]],
  [["Do you smell that? Rain, in about ten minutes. I'm never wrong."], ["It's completely clear.", "Ten minutes. Bring the washing in."], ["I like rain.", "Then you're standing in the right place."]],
  [["I said something sharp to my brother this morning. It's been following me around all day."], ["Go and tell him.", "It'd take two minutes, wouldn't it? Isn't that ridiculous?"], ["It'll pass.", "Will it? It looks bigger than it did at lunch."]],
  [["Third time I've come out for milk. I keep buying other things. Look at this lamp."], ["It's a good lamp.", "It's a VERY good lamp. Still no milk."], ["Write it on your hand.", "I did. It says 'lamp'."]],
  [["I used to run this road every morning. Now I walk it. You see more dogs this way."], ["Do you miss running?", "I miss having run. The running itself was awful."], ["How many today?", "Seven. One in a jumper."]],
  [["Someone left flowers on my step with no card. I've been nice to everybody all day, just in case."], ["Clever flowers.", "That's what I thought. Whoever it is, it's working."], ["Any suspects?", "Everyone. It's been a lovely day."]],
];
export function stranger(R, n) { const t = TALK[n % TALK.length], name = NAMES[Math.floor(R() * NAMES.length)]; return { name, stages: [{ lines: [...t[0], { ask: [[t[1][0], [t[1][1]]], [t[2][0], [t[2][1]]]] }] }], idle: ['Lovely to meet you.', 'Off you go, then. Mind the road.', 'Still walking? Good.'], color: ['#8a6a4f', '#4e7f8c', '#8b5a7a', '#6b8a3f', '#a8622f'][n % 5], pitch: 150 + Math.floor(R() * 200) }; }
export const LOOKS = [
  { skin: '#f0cdb0', hair: '#c99a4e', hairStyle: 'long', top: '#d98a72', bottom: '#5b6a86', dress: 1 }, { skin: '#7a4c34', hair: '#1f1a1c', hairStyle: 'short', top: '#88a6c4', bottom: '#4a4038', collar: '#fffaf0' }, { skin: '#e8bfa0', hair: '#8a8580', hairStyle: 'short', top: '#a3b27c', bottom: '#5b4a50', glasses: '#3b3634', belly: .04 }, { skin: '#d9a27e', hair: '#2e2420', hairStyle: 'bun', top: '#c65b46', bottom: '#2f3a4a', scarf: '#f1d9a0' },
  { skin: '#a86f4a', hair: '#2a201c', hairStyle: 'curly', top: '#5f9ea0', bottom: '#d8c9a4', bag: '#c65b46' }, { skin: '#f2cfb8', hair: '#b5552f', hairStyle: 'short', top: '#7d90b8', bottom: '#6d5a48', beard: '#b5552f', hat: 'beanie', hatCol: '#4f7a5a' }, { skin: '#c98f68', hair: '#4d3225', hairStyle: 'pony', top: '#e0b052', bottom: '#4f7a5a', vest: '#7d5240' }, { skin: '#edc4a8', hair: '#e8e4da', hairStyle: 'bun', top: '#6d8a94', bottom: '#6d8a94', dress: 1, hat: 'straw', hatCol: '#e6cf94', scale: .93 },
];
export const CONCERN = ["You look pale. Here, take your time.", "Goodness, you can hardly stand. Is something wrong?", "Your hand's on your chest. Does it hurt?"];
