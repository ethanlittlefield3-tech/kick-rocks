// ---------- the crew of the Lucky Strike ----------
// Seven people, one for each miner. A miner plays one of them: it sets the belt they start with, the face on the
// roster and at the camp table, and what they say out loud. Anyone nobody is playing stays aboard and talks on the radio.
// The host keeps who is who and picks every line, so the whole crew hears the same one.

export const CREW = [
  { id: 'dutch', name: 'Dutch', full: 'Dutch Varga', role: 'Foreman', blurb: 'Loud. Blames everyone. Secretly kind.', belt: ['jack', 'charge'], col: '#f08a2c' },
  { id: 'mo', name: 'Mo', full: 'Mo Okafor', role: 'Driller', blurb: 'Quiet. Talks only to the drill.', belt: ['lance', 'jack'], col: '#e8c53a' },
  { id: 'pip', name: 'Pip', full: 'Pip Rasku', role: 'Engineer', blurb: 'Fixes anything. Trusts no one.', belt: ['cutter', 'foam'], col: '#4a90d9' },
  { id: 'juno', name: 'Juno', full: 'Juno Kale', role: 'Scout', blurb: 'Reckless. Jokes under pressure.', belt: ['grapple', 'launcher'], col: '#35c2a0' },
  { id: 'doc', name: 'Doc', full: 'Doc Halloran', role: 'Medic', blurb: 'Dark humour. Steady hands.', belt: ['foam', 'grapple'], col: '#e04b4b' },
  { id: 'boom', name: 'Boom', full: 'Boom Santos', role: 'Blaster', blurb: 'Wants to blow up everything.', belt: ['charge', 'launcher'], col: '#ff6a36' },
  { id: 'ada', name: 'Ada', full: 'Ada Wren', role: 'Geologist', blurb: 'Calm. Odd. Listens to rock.', belt: ['lance', 'cutter'], col: '#a070e0' },
];
export const crewById = id => CREW.find(c => c.id === id) || CREW[0];

// what each of them says, by what just happened. hi: a layer starts. ore: picked some up. haul: fed the hopper.
// kill: killed something. hurt: took a knock. back: out of the medbay. mate: a crewmate went down. blast: a charge went off.
// fix: mended something on the Rig. bloom / glass / sump / kiln / works / living: the first look at that layer. spores: inside a cloud.
// heart: the first look at the heart. log: a recording an earlier crew left, just played.
// ward: the Warden got up. wardDead: it is scrap. wardWired: Pip rewired its core.
// queen: the Queen is awake. queenDead: she is dead. queenFed: she was fed and went. brood, broodDead, broodFed: the same three for the Broodmother (broodFed: the rot cut out of her). shatter: the Glass's last hall starts coming apart. gate: the Furnace Gate's magma starts coming up. ferry: the Ferryman comes up round the hull. ferryDead: it is dead. ferryPaid: it was paid its fare and went.
// own: what the crew hears after that character's personal moment (story.js), one line for each of its two choices; '' is a choice kept quiet.
export const BARKS = {
  dutch: {
    hi: ['Right. Nobody dies on my shift. That is an order.', 'Move it! This rock is not going to crack itself.'],
    ore: ['That is coming out of what you owe me.', 'Ore! Finally, somebody is working.'],
    haul: ['Hopper is fed. Who is next?', 'That is how it is done. Watch and learn.'],
    kill: ['Whose job was it to watch for those? Mine? Shut up.', 'And stay dead.'],
    hurt: ['Who did that?! Was that you?!', 'I am fine! Mind your own damn suit!'],
    back: ['Not a word. Not one word.', 'I meant to do that.'],
    mate: ['Damn it. Somebody get them back up. Now.', 'I said nobody dies! Can nobody follow one order?'],
    blast: ['A little warning next time!', 'Was that us? Tell me that was us.'],
    fix: ['Fixed. Like everything else round here, by me.', 'Who broke that? Do not answer.'],
    works: ['Somebody else\'s mess. Nobody touches anything that blinks.'], sump: ['Everybody stays out of the water unless I say so. I will not say so.'], kiln: ['Nobody walks on the orange. That is the whole briefing.'], bloom: ['Nobody touch anything. Nobody lick anything.'], glass: ['Quiet. That means you. All of you.'], living: ['It is rock. Red, wet rock. Keep digging.'],
    queen: ['Nobody told me about a big one! Who was on watch?!', 'That thing is NOT eating my drill. Get on it!'], queenDead: ['That is how it is done. Somebody write that down.'], queenFed: ['We do not feed the wildlife! ...Fine. It worked. Nobody tell anyone.'], brood: ['A tree. We are being held up by a TREE. Burn it down!', 'Roots first! Follow the lights and burn what they come from!'], broodDead: ['Timber. Everybody aboard.'], broodFed: ['We are gardeners now? ...It let go. I will take it.'],
    shatter: ['Everybody under something! The whole roof is glass!', 'Keep that drill running and keep your heads down. That is two orders.'],
    gate: ['Everybody off the floor! Up, in, anywhere but the floor!', 'Foam guns on those vents. Everyone else, keep this tub cool.'],
    ward: ['Big robot. Old robot. It is still just a robot. Knees, people!'], wardDead: ['Scrap it. Then strip it for ore.'], wardWired: ['Pip, you beautiful nerd. Did not doubt you once.'],
    ferry: ['Get that thing OFF my ship! Inside and out, everybody hit something!', 'Nobody gets eaten. That is an order. Hit its face when it comes in.'], ferryDead: ['Ferryman, my arse. Swim home.'], ferryPaid: ['We PAID it? I paid a fish. Write that in nobody\'s diary.'],
    spores: ['Cannot see a damn thing! Who is laughing?!'], heart: ['There it is. That thing owes us a ship.'], log: ['Another crew. Same hole. Nobody tell the others what that means.', 'Dead men\'s diaries. We are not them. Keep digging.'], own: ['Listen up. The helm never failed. Something took the stick off me. I lied to you.', ''],
  },
  mo: {
    hi: ['...', 'Easy, girl. We go again.'],
    ore: ['Hm.', 'She would have liked that seam.'],
    haul: ['For the drill.', 'Eat up, girl.'],
    kill: ['It was near the drill.', 'Hm.'],
    hurt: ['Mm.', '...ow.'],
    back: ['The drill missed me.', 'Hm.'],
    mate: ['...', 'The drill felt that.'],
    blast: ['Too loud. She does not like it.', 'Hm.'],
    fix: ['There, girl. Better?', 'She runs sweet now.'],
    works: ['Somebody drilled here before. Better drill than ours. Do not tell her.'], sump: ['Wet rock cuts slow. She will grind, but she will get there.'], kiln: ['She is running hot already. Keep the coolant topped up or we cook.'], bloom: ['Soft ground. She will run cool.'], glass: ['She sings down here. Hear it?'], living: ['She does not want to cut this. Neither do I.'],
    queen: ['...big.', 'She wants the drill. No.'], queenDead: ['Hm. Hush now, girl. She is gone.'], queenFed: ['...she was only hungry.'], brood: ['...roots. Deep ones.', 'Fire. Not the drill.'], broodDead: ['Hm. She fell soft.'], broodFed: ['...better. She breathes easy now.'],
    shatter: ['Plug is hard. Drill is harder.', '...hear that? The hall. Keep her turning.'],
    gate: ['She will cut the lid. She just will not like the bath.', 'Keep her turning. Ignore the smell. That smell is us.'],
    ward: ['It has my drill in a clamp. Nobody clamps my drill.'], wardDead: ['Clamp is off. Drill is free. Somebody hug that wreck for me.'], wardWired: ['You talked it round, Pip. I owe you a drink.'],
    ferry: ['Get its head when it comes through, I will hold the drill steady.', 'It is crushing my lady. Kill it gently. No, kill it hard.'], ferryDead: ['And she is still in one piece. Mostly.'], ferryPaid: ['Cheaper than a new hull. I will take it.'],
    spores: ['...'], heart: ['She has stopped humming.'], log: ['...they had a drill too.', 'Somebody loved that rig.'], own: ['...she says slow down. She says it does not like the teeth.', 'Quiet, girl. Just dig.'],
  },
  pip: {
    hi: ['I checked the seals. Twice. Because none of you did.', 'Do not touch my welds.'],
    ore: ['Mine. I counted it.', 'That goes in the log. With my name on it.'],
    haul: ['Weigh it again. I do not trust that scale.', 'One for the hopper. Somebody write it down.'],
    kill: ['Trust nothing with that many legs.', 'It was looking at my welds.'],
    hurt: ['Who pushed me? Somebody pushed me.', 'Suit breach. Knew I should have patched it myself.'],
    back: ['Who went through my locker while I was out?', 'Medbay stitched it wrong. I will redo it.'],
    mate: ['Told them not to trust the rock.', 'One less pair of hands. Great.'],
    blast: ['Check the hull. No. I will check the hull.', 'That shook something loose. It always does.'],
    fix: ['Good as new. Better. I do not trust new.', 'Fixed. Do not let Boom near it.'],
    works: ['This is all wired. Old, but wired. I could get some of this running.'], sump: ['Water and reactors. Two things that hate each other. Keep it off my deck.'], kiln: ['Every gauge I have just went yellow. Some of them are melting.'], bloom: ['Spores get in the filters. I just cleaned those filters.'], glass: ['Crystal resonates. One wrong note and we are paste.'], living: ['Rock does not have a pulse. I do not trust it.'],
    queen: ['That is eating my welds! MY welds!', 'I knew it. I said there would be a big one. Nobody listens.'], queenDead: ['Good. Now somebody help me patch what she chewed.'], queenFed: ['We are feeding it now? Fine. Cheaper than hull plate.'], brood: ['Those roots are on my hull. On. My. Hull.', 'Spores in the vents. Do you know what spores do to a filter?!'], broodDead: ['Good. Now somebody help me get mushroom out of the intakes.'], broodFed: ['It let go without a scratch on the plate. More of that, please.'],
    shatter: ['That was my hull! Glass! On my hull!', 'Foam the roof over the doors, I am not patching this all night.'],
    gate: ['Hull temperature is climbing. Somebody flush the coolant before we are soup.', 'Magma on my hull. Magma. On my hull.'],
    ward: ['Oh, look at the WIRING on that. I need its back open. Get it on its knees!'], wardDead: ['Shame. I would have loved to see inside it.'], wardWired: ['Got it! Core is ours. Say hello to the new crew member.'],
    ferry: ['Hull integrity dropping! Something is SQUEEZING us!', 'Patch the breach on its neck! On its NECK!'], ferryDead: ['I am going to be pulling teeth out of these plates for a week.'], ferryPaid: ['It took the ore and left. Can we do that with everything?'],
    spores: ['My filters! I just cleaned these!'], heart: ['That is no reactor. I know reactors.'], log: ['That recorder still runs? Who built that? I want one.', 'They wrote it all down and nobody came. Great. Good. Fine.'], own: ['This one was my sister. Nobody say anything.', 'Give me a minute. I am closing this one up.'],
  },
  juno: {
    hi: ['Last one to the bottom buys the beer!', 'What is the worst that could happen? Again.'],
    ore: ['Shiny! Dibs.', 'Ooh. Drinks are on this rock.'],
    haul: ['Special delivery!', 'Tip your scout.'],
    kill: ['Did everyone see that? Somebody saw that.', 'Squish. Next!'],
    hurt: ['Walk it off! I am walking it off!', 'Ha! Ow. Ha. Ow.'],
    back: ['Miss me?', 'Being dead is overrated. Two stars.'],
    mate: ['Okay, that one was not funny.', 'Hey. Hey! Get up, that is my bit.'],
    blast: ['Again! Again!', 'I felt that in my teeth!'],
    fix: ['Hit it till it worked. Engineering!', 'Fixed it. Do not tell Pip how.'],
    works: ['Robots! Old robots! Can I keep one?'], sump: ['Something just brushed my boot. I am fine. I am totally fine.'], kiln: ['My boots are sticking to the floor. That is new.'], bloom: ['Giant mushrooms! I am climbing one.'], glass: ['Shh. ...Shh. Okay, I cannot, it is too quiet.'], living: ['So we are inside it. Cool. Cool cool cool.'],
    queen: ['Oh, she is HUGE. Dibs!', 'Okay. Okay! New plan: do not get eaten.'], queenDead: ['Did everybody see that?! Tell me somebody saw that!'], queenFed: ['Aw. She likes me. Can we keep her?'], brood: ['She has a FACE. Why does she have a face?!', 'I see the lights! This way! No, wait, they go through the wall.'], broodDead: ['Biggest mushroom anybody ever killed. Me. I was there.'], broodFed: ['She hummed at me! Did you hear that? She hummed!'],
    shatter: ['It is SINGING. The whole place is singing! Is that bad? That is bad.', 'Glass from the ceiling, nice, love that, very normal.'],
    gate: ['The floor is lava. The FLOOR is LAVA. This is not a game!', 'I am on the roof of the Rig and I am staying on the roof of the Rig.'],
    ward: ['It is the size of a house and it has a GUN for an ARM!'], wardDead: ['Did we kill a building? I think we killed a building.'], wardWired: ['Pip made a friend! Can it carry me?'],
    ferry: ['That is a FISH. That is the biggest fish. Why does it have a lamp?!', 'I am not going in the water. I am never going in the water again.'], ferryDead: ['Fish fry! Everybody gets a bit!'], ferryPaid: ['Bye, lamp fish. Do not come back.'],
    spores: ['Who turned the lights off?!'], heart: ['Big. Red. Angry. I love it.'], log: ['Found another one! This planet is full of dead people\'s homework.', 'Ooh. Creepy. Play it again.'], own: ['Hey. Look at my map. Tell me that is not veins. Tell me we are not inside something.', ''],
  },
  doc: {
    hi: ['Try to die near the medbay. Saves me a walk.', 'I packed seven body bags. Do not make me count.'],
    ore: ['Worth more than your kidneys. I checked.', 'That will cover somebody\'s funeral.'],
    haul: ['Doctor\'s orders: more of that.', 'The hopper has a strong pulse.'],
    kill: ['Time of death: just now.', 'It did not suffer. Much.'],
    hurt: ['That is going to scar. Good.', 'Physician, heal thy fucking self.'],
    back: ['I have had worse. I have caused worse.', 'Stitched myself. Lovely work.'],
    mate: ['I will get the bag.', 'Called it.'],
    blast: ['And that is why I keep a bone saw.', 'Everyone still have ten fingers? Roughly?'],
    fix: ['It will live.', 'Patched. Take two bolts and call me in the morning.'],
    works: ['No bodies. Whoever built this either left or got tidied away.'], sump: ['If it bites you in the water, get out, then bleed. In that order.'], kiln: ['Burns I can treat. Lava I can only describe.'], bloom: ['Do not breathe it. Do not breathe near it.'], glass: ['Lovely. A whole layer of scalpels.'], living: ['That is tissue. Tissue heals. I watched it heal.'],
    queen: ['Large female, armoured, in a foul mood. Prognosis: ours is poor.', 'Try not to go in the mouth end.'], queenDead: ['Time of death: about bloody time.'], queenFed: ['First patient today to leave on her own legs.'], brood: ['Do not breathe that. Any of it. I mean it.', 'One large fungus, rooted, hostile. Treatment: fire.'], broodDead: ['Cause of death: us. Again.'], broodFed: ['Debridement of one necrotic root. Patient tolerated it better than you lot do.'],
    shatter: ['Falling glass. Stay under cover or I will be stitching your face.', 'Helmets do not stop that. Braces do. Build some.'],
    gate: ['Burns are my second favourite injury. Do not give me a favourite.', 'Anyone who goes in that comes back as a lesson.'],
    ward: ['When its belly lights, roll or jump. That beam will take you in half.'], wardDead: ['Everybody check your suits. That thing hit hard.'], wardWired: ['Remind me never to stand behind Pip at a fuse box.'],
    ferry: ['Bites inside the hull. Stay away from the breaches unless you are hitting it.', 'Teeth like needles. I can stitch that. Try not to make me.'], ferryDead: ['Cause of death: the crew. Next.'], ferryPaid: ['Nobody bled. I have nothing to do. I love it.'],
    spores: ['Breathe shallow. Or do not breathe.'], heart: ['Four chambers. I would know that anywhere.'], log: ['Cause of death: this planet. Same as the last one.', 'I have read worse charts. Not many.'], own: ['The rock is healing behind us. Like skin. I would stake my licence on it, if I still had one.', 'Hold still, you big bastard. This will only hurt a lot.'],
  },
  boom: {
    hi: ['Who wants to see something loud?', 'I brought extra. I always bring extra.'],
    ore: ['Ore is nice. You know what is nicer? Boom.', 'Could have got that faster with a charge.'],
    haul: ['Trade you all of it for more charges.', 'Hopper is fed. Can I blow something up now?'],
    kill: ['Should have used more.', 'Boom! ...Fine, that was not a charge. Still counts.'],
    hurt: ['Worth it!', 'Ha! Do that again!'],
    back: ['What did I miss? Did something blow up?', 'I am back, baby! Who has my charges?'],
    mate: ['Aw, hell. I liked that one.', 'They would have wanted a bigger bang.'],
    blast: ['YES! Did you see that?!', 'BOOM! That is my name!', 'Fire in the fucking hole!'],
    fix: ['Fixed it. Bit boring.', 'There. Now can I break something?'],
    works: ['Old machines blow up the same as new ones. Just saying.'], sump: ['Charges work underwater. I checked. Do not ask how.'], kiln: ['Everything down here is already on fire. Takes the fun out of it.'], bloom: ['I bet these burn great.'], glass: ['One charge. The whole place rings. Please?'], living: ['I do not care what it is. It blows up like anything else.'],
    queen: ['Finally! Something worth a whole satchel!', 'Plates? I have got something for plates.'], queenDead: ['Again! Is there another one? Tell me there is another one.'], queenFed: ['We could have blown her up. I am just saying.'], brood: ['Fire, you say? I can do fire.', 'Four roots, four satchels. I have done the sums.'], broodDead: ['That went up beautifully. Did you see the cap go?'], broodFed: ['One little burn? That is all she wanted? ...What a waste of a mushroom.'],
    shatter: ['I did not do this one. For once. Write that down.', 'A whole cathedral coming down and I did not even light anything. Shame.'],
    gate: ['A whole furnace and I am not allowed to throw anything in it. Rude.', 'Charges in magma do nothing. I checked. Do not ask how.'],
    ward: ['Armour, you say? I have just the thing.'], wardDead: ['That is what a charge is for. Nobody tell me it was a waste.'], wardWired: ['Aw. I had a charge ready for that.'],
    ferry: ['Open your mouth, big fella. I have something for you.', 'Charges on the coils! No, wait, it is round the hull. Small charges on the coils!'], ferryDead: ['Calamari. Big calamari.'], ferryPaid: ['We paid it. I had a charge ready and we PAID it.'],
    spores: ['Light it! Somebody light it!'], heart: ['Biggest target I ever saw.'], log: ['Did they try blowing it up? They never say if they tried blowing it up.', 'Boring. Not one explosion in the whole thing.'], own: ['', 'Dutch. Take this off me before I use it. Do not ask where I kept it.'],
  },
  ada: {
    hi: ['The rock is listening. Be polite.', 'It knows we are here.'],
    ore: ['Thank you.', 'It let me have that one.'],
    haul: ['We take so much.', 'The hopper is never full, is it.'],
    kill: ['I am sorry. I am.', 'It was only doing what it is for.'],
    hurt: ['It pushed back.', 'That is fair.'],
    back: ['It was quiet there. I did not mind.', 'The rock sent me back.'],
    mate: ['The rock keeps what it is given.', 'Hush. Listen. ...No. Gone.'],
    blast: ['It felt that. So did I.', 'Please stop shouting at it.'],
    fix: ['There. It was only tired.', 'Machines hurt too, a little.'],
    works: ['This is not a ruin. It is a station. It is still listening.'], sump: ['Groundwater this deep means it is flowing somewhere. Down, probably.'], kiln: ['Basalt. This was all liquid once. Some of it still is.'], bloom: ['It is all one thing, you know. Everything growing here.'], glass: ['It is singing. Do not sing back.'], living: ['I told you. I told you it was alive.'],
    queen: ['She is a mother. Look at her. She is only keeping us out.', 'The rock is afraid for her. Can you not hear it?'], queenDead: ['She was guarding it. We killed something that was guarding it.'], queenFed: ['There. You see? It never wanted any of this.'], brood: ['She is so old. Older than the Bloom. Do we have to?', 'She is not angry. She is holding on. There is a difference.'], broodDead: ['The whole garden went quiet. Listen. It is all gone quiet.'], broodFed: ['She was sick, and she asked, and we helped. Remember that this happened.'],
    shatter: ['It is not angry. The hall is just old, and we are loud.', 'The plug is the last of the Glass. Once we are through, it all lets go.'],
    gate: ['It is not attacking us. It is a wound, and we just opened it.', 'Seal the vents. The pressure goes somewhere, but slower.'],
    ward: ['The first people built that to keep something in. Or to keep us out.'], wardDead: ['Its core is the oldest power source I have ever seen. Was.'], wardWired: ['It obeys us now. I do not know how I feel about that.'],
    ferry: ['It has carried things down before. The bones in the pool are not all animals.', 'The light on its head is the same green as the recordings. I do not like that.'], ferryDead: ['It was old. Older than any crew down here.'], ferryPaid: ['It takes a fare and lets you pass. Somebody taught it that.'],
    spores: ['It does not want us to see this part.'], heart: ['Hello. I am sorry about the others.'], log: ['It is all the same story. Every one of them. Listen to it.', 'It kept their voices. It kept every one of them.'], own: ['It knows we are here. It is not angry. Please stop hitting it for a minute.', ''],
  },
};
export const barkCount = (who, k) => ((BARKS[who] || {})[k] || []).length;
export const barkLine = (who, k, i) => { const l = (BARKS[who] || {})[k]; return l && l.length ? l[((i | 0) % l.length + l.length) % l.length] : ''; };

// ---------- faces: 24 x 24 pixels each, drawn here ----------
// skin, shade, hair; then what makes each of them who they are
const LOOK = {
  dutch: { skin: '#d9906c', shade: '#b06a4c', hair: '#9a9a96', cut: 'buzz', brow: '#6f6f6c', tash: '#b9b9b4', mouth: 'scowl' },
  mo: { skin: '#6b4430', shade: '#4f3122', hair: '#1c1512', cut: 'bald', brow: '#1c1512', beard: '#241a15', muffs: '#e8c53a', mouth: 'flat' },
  pip: { skin: '#f0c9a8', shade: '#cf9f80', hair: '#d8562a', cut: 'bun', brow: '#a5401f', goggles: 1, freckles: 1, mouth: 'flat' },
  juno: { skin: '#c99468', shade: '#a47248', hair: '#24202a', cut: 'side', streak: '#35c2a0', brow: '#24202a', scar: 1, mouth: 'grin' },
  doc: { skin: '#c8a27c', shade: '#a27f5c', hair: '#e6e6e0', cut: 'thin', brow: '#bdbdb6', specs: 1, stubble: '#9a8f84', mouth: 'smirk' },
  boom: { skin: '#9a6238', shade: '#774826', hair: '#f2d23a', cut: 'hawk', brow: '#2a1c12', soot: 1, mouth: 'teeth' },
  ada: { skin: '#b98a66', shade: '#94684a', hair: '#15131c', cut: 'long', brow: '#15131c', sleepy: 1, ring: '#f2d23a', mouth: 'smile' },
};
const faces = {};
export function portrait(id) {
  if (faces[id]) return faces[id];
  const c = document.createElement('canvas'); c.width = c.height = 24; const g = c.getContext('2d'), L = LOOK[id] || LOOK.dutch, me = crewById(id);
  const P = (x, y, col, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  P(0, 0, '#15171c', 24, 24); for (let y = 0; y < 24; y += 2) P(0, y, '#191c22', 24, 1); P(0, 0, me.col, 24, 1); P(0, 23, '#0c0d10', 24, 1);
  // shoulders and the suit's collar, in the role's colour
  P(3, 19, '#3a3f48', 18, 5); P(4, 18, '#4a505a', 16, 1); P(9, 18, me.col, 6, 2); P(10, 20, '#2a2e35', 4, 4); P(3, 19, me.col, 2, 5); P(19, 19, me.col, 2, 5);
  // neck, head, ears
  P(10, 15, L.shade, 4, 4); P(7, 5, L.skin, 10, 11); P(8, 4, L.skin, 8, 1); P(8, 16, L.skin, 8, 1); P(15, 6, L.shade, 2, 10); P(9, 16, L.shade, 7, 1); P(6, 9, L.skin, 1, 3); P(17, 9, L.shade, 1, 3);
  // hair
  const H = L.hair;
  if (L.cut === 'buzz') { P(7, 4, H, 10, 2); P(8, 3, H, 8, 1); P(7, 6, H, 1, 2); P(16, 6, H, 1, 2); }
  else if (L.cut === 'bun') { P(7, 3, H, 10, 3); P(6, 5, H, 2, 4); P(16, 5, H, 2, 3); P(10, 1, H, 4, 2); P(11, 0, H, 2, 1); }
  else if (L.cut === 'side') { P(7, 3, H, 10, 3); P(6, 4, H, 2, 6); P(8, 6, H, 3, 1); P(12, 2, L.streak, 4, 2); P(15, 4, L.streak, 2, 2); }
  else if (L.cut === 'thin') { P(7, 4, H, 2, 3); P(15, 4, H, 2, 3); P(6, 6, H, 1, 4); P(17, 6, H, 1, 4); P(10, 3, H, 4, 1); }
  else if (L.cut === 'hawk') { P(10, 0, H, 4, 5); P(11, 5, H, 2, 1); P(9, 2, H, 1, 2); P(14, 2, H, 1, 2); }
  else if (L.cut === 'long') { P(7, 3, H, 10, 3); P(5, 5, H, 3, 13); P(16, 5, H, 3, 13); P(8, 6, H, 2, 1); P(6, 4, H, 1, 2); P(17, 4, H, 1, 2); }
  if (L.muffs) { P(5, 8, L.muffs, 2, 5); P(17, 8, L.muffs, 2, 5); P(6, 4, '#3a3f48', 1, 4); P(17, 4, '#3a3f48', 1, 4); P(7, 3, '#3a3f48', 10, 1); }
  // brows, eyes
  P(8, 8, L.brow, 3, 1); P(13, 8, L.brow, 3, 1); if (L.mouth === 'scowl') { P(10, 9, L.brow); P(13, 9, L.brow); }
  if (L.sleepy) { P(8, 10, L.shade, 3, 1); P(13, 10, L.shade, 3, 1); P(9, 11, '#15131c'); P(14, 11, '#15131c'); }
  else { P(8, 10, '#f4f1e8', 3, 1); P(13, 10, '#f4f1e8', 3, 1); P(9, 10, '#1a1410'); P(14, 10, '#1a1410'); }
  if (L.specs) { g.fillStyle = '#c9d2dc'; for (const x of [7, 12]) { g.fillRect(x, 9, 5, 1); g.fillRect(x, 12, 5, 1); g.fillRect(x, 9, 1, 4); g.fillRect(x + 4, 9, 1, 4); } P(11, 10, '#c9d2dc', 2, 1); }
  if (L.goggles) { P(7, 5, '#3a3f48', 10, 2); P(8, 5, '#7fd4ff', 3, 2); P(13, 5, '#7fd4ff', 3, 2); P(9, 5, '#e8f8ff'); P(14, 5, '#e8f8ff'); }
  if (L.scar) { P(15, 7, '#f0d0c0'); P(15, 8, '#f0d0c0'); P(16, 9, '#f0d0c0'); }
  if (L.freckles) for (const [x, y] of [[8, 12], [10, 13], [14, 12], [15, 13], [12, 12]]) P(x, y, L.shade);
  if (L.soot) { P(8, 12, '#2a221c', 3, 2); P(14, 6, '#2a221c', 2, 1); }
  // nose, mouth, what grows round it
  P(12, 11, L.shade, 1, 2); P(11, 13, L.shade, 2, 1);
  if (L.beard) { P(7, 13, L.beard, 10, 3); P(8, 16, L.beard, 8, 1); P(10, 14, L.skin, 4, 1); }
  if (L.stubble) for (let y = 13; y < 17; y++) for (let x = 8; x < 16; x++) if ((x + y) % 2 === 0) P(x, y, L.stubble);
  if (L.mouth === 'scowl') P(10, 15, '#5a2a22', 4, 1);
  else if (L.mouth === 'grin') { P(10, 14, '#5a2a22', 5, 1); P(10, 15, '#f4f1e8', 4, 1); P(9, 14, '#5a2a22'); }
  else if (L.mouth === 'teeth') { P(9, 14, '#3a1a14', 6, 2); P(10, 14, '#f4f1e8', 4, 1); P(12, 14, '#3a1a14'); }
  else if (L.mouth === 'smirk') { P(10, 15, '#5a2a22', 4, 1); P(14, 14, '#5a2a22'); }
  else if (L.mouth === 'smile') { P(10, 15, '#6a3028', 4, 1); P(9, 14, '#6a3028'); P(14, 14, '#6a3028'); }
  else P(10, 15, '#5a2a22', 4, 1);
  if (L.tash) { P(9, 13, L.tash, 6, 1); P(8, 14, L.tash, 2, 2); P(14, 14, L.tash, 2, 2); }
  if (L.ring) P(18, 12, L.ring, 1, 2);
  return (faces[id] = c.toDataURL());
}
