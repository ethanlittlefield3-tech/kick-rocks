# KICK ROCKS

A 2D pixel co-op for 1 to 7 space miners, in the browser, on PC (mouse and keyboard), Xbox controller and phone.
The ore hauler *Lucky Strike* got pulled down by a planet that turns out to be alive. The crew is pissed, so they dig down to its heart and kick it.

Play: **https://ethanlittlefield3-tech.github.io/kick-rocks/** (one person hosts, the others join with the code or the invite link).

Made from the Nunchuck Studios kit (three.js, PeerJS, host-authoritative). The full design is in the scope doc; this repo builds it in phases.

## Phase 5: skills and fights (this build, in progress)

- **The team tutorial.** After the opening, POOP reads each miner a briefing, six short pages: what happened, the job (layer by layer to the heart, the drop lever, camp nights), keeping the Rig alive (fuel, heat, air, hull, the hub), how to play on whatever the miner holds (keyboard and mouse, a controller or a phone, each with its own buttons), what gets better (skills, tool ranks, team combos), and the first shift. It opens by itself the first time a browser plays, and is in the pause menu as Briefing; the crew can see who is still reading it.
  - **The first shift** is POOP's list for the first layer, in the corner under the wrist screen: burn into rock, switch tools and use the other one, tip a pack into the chute, feed the reactor, start the drill, build something, look at the hub, learn a skill. Anyone can tick any job and everyone sees it ticked. When the list is done, every one of the seven gets a skill point, and the list leaves the corner.
- **The burner.** The pickaxe is gone: every miner carries a hand laser. Hold dig and what is in front of you burns away, a grain at a time and with nothing left lying, so you walk as you burn. Aimed level it cuts a level tunnel with room for the helmet; aimed up or down and ahead it cuts stairs (and you walk back up them without a jump); aimed straight up or down, a shaft. Harder rock burns slower; hull and bedrock do not burn. Buried, it burns you out. It works on creatures as the pick did (a crawler's shell shrugs it off, a walker pops), and it is heard. Rubble still comes from cave-ins, blasts and the jackhammer.
- **Getting about without getting stuck.** The boots walk up a step of three grains, the head ducks under a low roof (a gap of four grains is enough, at a crawl), a jump that all but makes a ledge makes it, a pebble by the boots no longer catches a miner in mid-air. On a ladder a miner comes to the middle of it, so a hatch no longer stops one who grabbed it off-centre (it did, from five grab spots in twelve), and holding down on the rim of a hatch shuffles them over the ladder. Rubble: a miner climbs out of what is shallow (ducking under the roof if need be); buried deeper they are pinned as before, but the burner burns away whatever lies on its own miner, so nobody waits to be dug out.
- **A host out of sight.** A browser gives a tab that is hidden or behind another window almost no animation frames and holds its timers to one a second, and the dig ran at a tenth of its speed in one-second jumps for the whole room. The host now steps the game by the time that really passed whenever its picture falls behind, asked to by a worker's timer and by every message a miner sends. On a sharp screen the picture is refitted when the quality level changes (it went off-centre). F3 shows frames a second and the worst frame of the last five seconds.
- **Thin decks hold.** Loose things used to look only at where a frame's flight would end, so anything fast went clean through a deck or the hull, which are two grains thick: a chunk dropped aboard now and then, a boulder at full tilt most times, a thrown charge one time in five, and a leaping crawler could come in through the hull. They all move in steps of 3 pixels now. A glass crawler or a rock-eater that landed on a single grain of a curved wall used to lie there for good (it had nothing to grip and nowhere to fall): it gets up.
- **Skills.** Each of the seven has three branches of four skills (84 in all), and a branch is learned from the top. A skill costs one point. Every character starts a descent with one point, gets two more at every camp night and one for their moment of their own; it all goes when the descent does, so a crew builds differently every time. A skill belongs to the character, not to whoever plays them: trade places and you get theirs. Open the screen from the pause menu or at the camp table.

  | | Branches | Special move |
  | --- | --- | --- |
  | Dutch, foreman | Command, Haul, Grit | Rally shout: the crew near him runs and digs a quarter faster for 12 seconds |
  | Mo, driller | Bore, Rig, Breaker | Quake-stomp: everything alive nearby is stunned |
  | Pip, engineer | Build, Fix, Rewire | Overclock, from aboard: 20 seconds of a faster, cooler drill |
  | Juno, scout | Move, Sight, Trail | Wrist sonar: the whole crew sees what is alive through the rock for 8 seconds |
  | Doc, medic | Patch, Air, Ghostline | Field patch: mends the suit of everyone beside him |
  | Boom, blaster | Charges, Fire, Demolition | The big one: a satchel with nearly twice the blast |
  | Ada, geologist | Listen, Stone, Heart | Hush: everything alive nearby forgets what it was doing |

- **What skills change.** A miner's own numbers (how hot the burner burns, how far a lance bores, heat, battery, speed, jump, falls, air, armour, blasts, kicks, the pack, the lamp, how far they are heard, who the creatures go for, what building costs, how long they stay dead), and a few of the whole crew's for as long as somebody plays that character (the drill's heat and speed, jams, the breaker, coolant, fuel, a hull that mends itself, the planet's mood, how many creatures it sends). The foreman's hand can count twice in every vote; the medic can leave a dying crewmate standing once a layer; the geologist's hub shows the planet's mood as a number.
- **Special moves.** The one skill in each tree marked SKILL puts a move on the skill button (G, the left trigger, or on a phone a button named for the move). It shows on the belt with how soon it is ready again.
- **The Queen**, the first layer's guardian. The first layer now ends in her nest: a long cavern, sealed in rock, right across the Rig's path, with its floor level with the sills of the side doors once the Rig has come to rest. She is a rock-eater 80 pixels long and she sleeps at one end of it on her hoard, with what is left of an earlier crew lying about and three boulders a side. She wakes when the hull settles on her floor (or when somebody walks into her, or hits her), goes to the hull and chews it, a bite every few seconds, and **the drop lever is locked until she is dealt with**. The hub's list says so, and she has a bar over her head.
  - **Her plates turn everything** that is not heavy: the burner, the lance, the cutter, a boot, a launched chunk. A jackhammer kept on her plates (ten hits) tips her onto her back. So does a blast, a kicked boulder, the roof coming down on her, Mo's quake-stomp, and her own charge: she rears, then lunges at whoever is out in the open and level with her, and if she runs into a wall or the hull instead she lays herself out (the hull takes a dent).
  - **On her back** for about three seconds everything hurts her, but one spell costs her a third of her health and no more, so it takes at least three. She gets up with her plates shut for four seconds. At two thirds and at one third of her health she screams, rock-eaters come out from under her and grit comes out of the roof. Her health goes by the size of the crew (36 alone, 132 for seven).
  - **Killing her** frees the lever, leaves ore and shards, sours the planet, and gives every one of the seven a skill point. The last blow can be a boot.
  - **A planet the crew has been kind to has a Queen who only wants feeding.** She sits on the hull, harms nobody and holds the Rig all the same. Stand beside her and use: she takes ore out of your pack (4 alone, 10 for seven). Fed, she lets go, goes back into the rock, the planet likes the crew better, and everyone gets the same skill point. Hurt her while she begs and she is a fight again.
  - Foam holds her for a second, and not again for six. A grapple does not move her. Hush makes her stop and wait a few seconds.
- **The Broodmother**, the Bloom's guardian. The fungus layer ends in her garden: a cavern grown over with fungus, right across the Rig's path like the Queen's nest. She is rooted at one end of it and nothing gets through her bark. She wakes when the hull settles on her floor (or a miner comes close, or touches her or a root), and **her roots hold the Rig: the drop lever is locked** until she is dealt with.
  - **Four roots, each ending in a bulb**, and she feeds from one at a time: one out in the open at the far end, one hanging from the roof, one shut in the rock behind her (a vein in the floor runs to it), one under the floor on the other side of the Rig. The one she is feeding from is open and bright, and motes of light run from it to her mouth through whatever is in the way: follow the lights. The order is the planet's seed's.
  - **Only fire burns a root**: the burner held on it, the plasma cutter, a blast. A jackhammer, a lance or a boot does nothing. Fire on a root she is not feeding from burns nothing and gets a cloud of spores in the face. A root's health goes by the size of the crew (16 alone, 52 for seven), so a crew burns it together. The bar over her head is the open root's, and says which root the crew is on.
  - **While a root is whole** she spits a cloud of spores at one of the crew every seven seconds, wherever they are (faster once two roots are gone), and drops a spore walker every eleven. Each root that goes drops more walkers, and the next opens two seconds later.
  - **With the last root burnt she wilts.** Any blow puts her down then, a boot included, and if nobody bothers she dries out and dies in fifteen seconds. Her spores die with her, the lever is free, she leaves ore and shards, the planet sours, and every one of the seven gets a skill point.
  - **A planet the crew has been kind to has a Broodmother with one rotten root**, black instead of bright, who only wants it cut out. Burn that one and no other: she lets the Rig go and stays where she is, the planet likes the crew better, and everyone gets the same skill point. Burn a healthy root, or hit her, and she is a fight after all.
- **The Glass's last hall**, the crystal layer's disaster: no guardian, the cavern itself. The Glass ends in a tall hall lined with crystal, with glass spikes hanging from its roof, and the Rig lands on a **plug of crystal** it has to drill through before it can drop (the lever has nothing to do with it: the drill does). Run the drill and it grinds down, about two minutes at a slow throttle and one at full, with all the heat and jams that costs.
  - **The hall comes apart while the drill runs.** A spike glints and trickles grit for a second, then falls: on a miner out in the hall more often than not, otherwise anywhere, and often straight down the Rig's shaft. Glass on a miner takes a third of their suit; glass on the hull dents it and sometimes breaks a breach open on that side. A brace or foam above catches it. It comes about every six seconds for one miner and nearer four for seven, faster as the plug thins, slower on a planet the crew has been kind to.
  - **Through the plug, the floor goes.** The drop counts down by itself, the roof comes down for the last fifteen seconds, and anyone outside is left behind. The bar over the Rig says how far through the crew is, and why the drill has stopped if it has.
- **The Furnace Gate**, the Kiln's disaster: no guardian, a flood. The Kiln ends in a low chamber over a cap of rock, with six vents in the floor on either side of the Rig, and the Rig lands on a **plug** it has to drill through, like the Glass's. The moment the drill starts, the furnace under it wakes.
  - **The magma comes up from the vents** and fills the chamber a row at a time, around the Rig and over anyone left outside. The more vents are open, the faster it rises: a foam gun on a vent sets it shut, and with every vent sealed it only creeps. The bar over the Rig says how high it has come.
  - **The hull sits in it.** The deeper the Rig is sunk, the faster its heat climbs, on top of what the drill costs, so somebody has to keep the coolant up while the drill works.
  - **Through the plug, the floor goes** and the magma pours in after the Rig, faster now: anyone still outside when the drop comes is left behind in it.
- **Relics.** Every layer but the heart's hides a vault an earlier crew sealed: a small room shut in the rock beside a cave, framed in scrap, with a window of crystal that glows through the cave wall. Burn in and a relic lies on a bone plinth. Whoever takes it gives its one strange power to the character they play, for the rest of the descent (it rides down with the Rig and is in the save). A character holds one relic; taking another leaves the old one where the new one lay, for someone else. A descent holds a different set each time, never the same one twice:

  | Relic | What it does |
  | --- | --- |
  | Spring Heel | Jump again in mid-air |
  | Glass Eye | Feel what is alive through the rock around you |
  | Lung Stone | Your suit's tank lasts twice as long |
  | Feather Bone | No fall ever hurts you |
  | Hush Stone | Everything you do makes half the noise |
  | Second Wind | Once a layer, a blow that would kill you leaves you standing |
  | Ember Heart | Your burner cuts a third faster |
  | Deep Pouch | Carry six more chunks |

- **Planet traits.** Every descent is a new planet with a survey number, a nickname the old crews gave it, and two or three traits from its seed, said in the feed as each layer starts and shown at the camp table: *Hollow* (huge caverns), *Drowned* (flooded caves, deeper pools), *Old* (the recordings no other descent holds turn up on its middle layers, so one descent can find them all), *Feverish* (the Rig heats 30% faster, tools 25%), *Restless* (a quake every two and a half to three and a half minutes after a humming warning: everyone is shaken and the roof over anyone out in the caves comes down as gravel) and *Hungry* (creatures come 30% more often and eat ore lying about).
- **The Wall of Crews.** Every descent that ends goes up on a wall on the title screen, in each crewmate's own browser: the date, the planet, who played whom, how deep they got, how it ended, the crew's best moment from the diary, and a pixel postcard of the crew round the fire from each of the last three camp nights. Up to 40 crews, newest first.
- **Your old crews come back.** When the host's wall has a crew that lost its Rig, the newest one lies wrecked in a later layer of the next descent (where they went down, never the first layer), with a little left in the hold and a recorder that speaks in that crew's own names.
- **The heart's final fight** (three phases, then the kick). When the Rig breaks through into the heart's chamber, the heart fights back. *Its defences*: nerve knots (three, up to five for a big crew) grow on the chamber's walls and hold a sheath of bone round the heart, and while any of them lives, waves of antibodies pour out of the walls and come for the crew whatever the planet's mood. Anything that hurts a creature hurts a knot, fire most. *The heart*: with the knots dead the bone falls away. Burn it, cut it, blast it or kick it; it beats faster the less of it is left, and every third beat it swells red and heaves a shockwave through the chamber that takes a bite out of every suit near it and throws everyone back. A roll goes through it. *The kick*: hurt enough, it stops. The crew votes on what the kick is for, and has 30 seconds to land five kicks; miss the window and it starts beating again with a third of itself back. The planet's mood decides the choice: an angry planet only offers *Crack it*; otherwise the vote is *Crack it* or *Wake it*, and a kind planet offers *Wake it* or *Stay and keep it*. Two more endings: a crew whose host has heard every earlier crew's recording (over any number of descents) gets a choice nobody else sees, *Kick it in time*, against the kindest one the mood offers; and if the whole crew dies at the heart, their ghosts get up and finish the kick themselves. The last line is always "Kick rocks, bubba"; the results say what it meant.
- **Fights.** Your suit is your health. Every miner can **dodge roll** (Shift, L3, ROLL): tucked down for a third of a second, a good way along the floor, and a blow (a creature's bite, a spike, a boulder, a blast) misses a miner mid-roll. A cloud of spores, a fall or a lack of air does not. A hard blow that lands may also **crack the visor** (crazed glass over the view, and the helmet lamp reaches less; twice is worse) or **nick the air line** (off the hose, the tank empties 1.8 times as fast, and the suit hisses and puffs). The suit bar and the air bar say so, and the crew can see both. Three seconds aboard the Rig patches both, and so does Doc out in the caves, holding use beside the crewmate for a second and a half. Doc's field patch mends them too, and so does coming back after dying.
- **Tool mastery.** A tool gets better the more a character uses it, for the rest of the descent: three ranks a tool, a named upgrade at each. Only a use that does something counts (rock worked on, something alive hit, a charge thrown, a chunk fired, a hook that caught), so hammering the air teaches nothing. Like skills, mastery belongs to the character, rides down with the Rig, is in the save, and is gone when the descent is. The rank shows in the corner of the tool on the belt, with a thin line for how far the next one is, and the locker lists what each tool has learned and what comes next.

  | Tool | I | II | III |
  | --- | --- | --- | --- |
  | Burner | Hot lens: burns 15% faster | Sparks: double harm to anything alive | White heat: a fifth faster again |
  | Jackhammer | Knockback: throws what it hits twice as hard | Cold bit: runs a quarter cooler | Rattler: bites deeper, stuns longer |
  | Charges | Good arm: thrown a quarter further | Fourth stick: one more on the belt | Packed tight: a blast 15% wider |
  | Drill lance | Long bit: bores a fifth deeper | Barbed: double harm | Quick hands: thrusts a quarter faster |
  | Plasma cutter | Fat cell: battery lasts a third longer | Hot arc: double harm | Wide arc: cuts a wider hole |
  | Grapple | Long line: a fifth more rope | Fast reel: reels in 40% faster | Iron grip: yanks 40% harder |
  | Foam gun | Big tank: ten more gobs | Tar: creatures stuck 60% longer | Stairs: every gob sets as a flat step |
  | Ore launcher | Rifled: chunks fly a fifth faster | Heavy load: one more harm a chunk | Recycler: every fourth shot is free |

- **Team combos.** Six things two of the crew can do that neither can alone: one sets it up, the other finishes it, and the world pays a bonus. One miner's own two hands never make one. The words jump up where it happened, the two who did it are named in the feed, the first of each kind goes in the diary, and the log book has a page of all six with how each is done and how many the crew has pulled off. The count rides down with the Rig and is in the save.

  | Combo | One of you | The other | What it is worth |
  | --- | --- | --- | --- |
  | Sitting duck | sticks a creature in foam | hits it while it is stuck | double harm for as long as the foam holds |
  | Tee-up | stuns a creature (jackhammer, lance, quake-stomp) | boots it | the boot hits three times as hard and sends it twice as far |
  | Swing | kicks a boulder | hooks it with the grapple inside three seconds | it comes round half as fast again and hits twice as hard |
  | Skeet | throws a charge | shoots it with the ore launcher | it goes off there and then, a third wider |
  | Packed charge | lays foam | sticks a charge on it or beside it | a blast 40% wider |
  | Called shot | pings with the wrist sonar | runs a lance through something the ping shows | double harm |

  A boulder that has been kicked or hooked now hurts any creature in its way (4 of harm, a glass crawler's shell is cracked instead), not only the Queen.

- Still to come in this phase: relics, more to a fight (a cracked visor, a nicked air line, a dodge, carrying a crewmate), and the guardians of the other layers.

## Phase 3 and 4: the first chapter and the story

- The tool belt. Every miner carries the burner and two tools picked at the locker in the airlock; the swap button changes what is in your hands. A tool never hurts a crewmate; a blast, a cave-in or a flood hurts whoever is standing there.
  - Jackhammer: ten narrow bites a second, stuns and knocks back what it hits, overheats.
  - Charges: three sticks. A thrown one sticks where it lands and goes off after a short fuse: a round hole (bedrock too, near the middle), cracked rock around it, anything loose thrown, anything close dead. One sets off the next. A blast against the hull costs hull.
  - Drill lance: a slow thrust that bores a long thin hole far past a pick's reach, through whatever is in it.
  - Plasma cutter: a short beam that cuts every rock at the same speed (crystal like dirt), turns ice to water, burns creatures and welds a hull breach shut in half the time. Runs off a battery that charges aboard.
  - Grapple: the hook holds in rock (hold to reel in, down to pay out, jump to let go) or yanks a loose thing, a creature or a crewmate toward you.
  - Foam gun: gobs of foam that set hard in air and water: plugs, steps, bridges. A creature caught in it is stuck for a while. Foam with nothing to hold on to falls apart.
  - Ore launcher: fires chunks out of your pack. They hurt, they can be caught by a crewmate, and ore that lands under the turning drill goes up into the hopper.
- Building. The build button opens the kit: a ghost of the piece shows where it will go (green if it fits and you can pay, red if not), dig places it, the build button again steps to the next piece and then puts the kit away. Pieces are paid for out of your pack, on the spot.
  - Ladder (1 ore): stands on the ground, or on top of another ladder; up to 40 px a piece, shorter under a low roof.
  - Brace (1 ore): a steel beam of real grains, up to 32 px wide, with posts down to the floor if it is near. It holds up a roof that would cave in, bridges a gap and can be stood on. A blast still takes it.
  - Lamp (1 crystal): sticks to rock and lights the cave. Frost mites go for it before they go for you.
  - Air pod (2 ore + 1 ice): about a minute of air for anyone standing by it, away from the Rig's lines.
  - What the crew built goes when its rock goes, when a blast reaches it or when the Rig comes down on it.
- Glass crawlers, the third creature family. They sleep in the caves beside the crystal, blind, under a shell of grown glass. They hunt by sound: a burner, a tool, a blast, a cave-in, a kick or boots at a run all carry (a jackhammer much further than a burner). One that hears something goes to where the sound was, jumps the last stretch, cuts whoever it finds and, with nothing more to hear, settles back to sleep. Standing still or walking slowly is safe. The shell turns the burner, the lance, the cutter and launched chunks; a jackhammer cracks it off (so does the edge of a blast, and the middle of a blast just kills it), and then it dies like anything else and drops a crystal.
- Long messages. The network library refuses a message of 16 KB or more, which dropped anyone who joined a dig that was well under way. The kit now sends long messages in pieces (fixed in `src/kit/net.js`, and sent back to nunchuck-kit).
- The grapple could not lift a standing miner on a slow machine (under about 22 frames a second the boots were put back on the floor every frame). Fixed, and the rope now pulls as far as there is room for.
- Layers. A descent is a stack of layers, each a cave of its own made from the planet's seed and the layer's number (two for now: the Crust, then the one with the heart in it). The first has the sky and the crater; the ones under it are sealed rock that the Rig breaks into from above. Only the last one holds the heart.
- The drop. When the drill reaches the floor of a layer the throttle becomes the drop lever. Pulling it starts a count of 15 seconds that everyone sees (pull it again to call it off); when it runs out the Rig goes down, and anyone who is not aboard is left behind.
- Camp night. Between two layers the crew sits in the galley. POOP reads the layer back to them (who died, who hauled, who built, who got left outside), everyone votes on dinner (it changes the next layer a little: harder picks, tougher suits, bigger tanks or bigger packs), anyone can say something from a short list, and when the crew is ready the host drills on.
- Saving. Every camp night saves the descent in the host's browser: the planet's seed, the layer that comes next, what the Rig is carrying, dinner, and each miner's running tally by name. The host can keep it as a file too, and load that file on another machine. The front page and the room offer "Continue" when there is a save. Cracking the heart ends the descent and its save.
- Losing the Rig below the first layer puts the crew back at the last camp night with half the hopper, less fuel and a dent in the hull, instead of ending the descent.
- The crash site. The wreck of the Lucky Strike lies on the surface beside the crater, broken in two, with a couple of fires still going. Its plating is scrap: a burner cuts it up and it comes away as ore for the reactor, so stripping the ship is the crew's first fuel. There are a few chunks of ore and ice left in the hold, and the flight recorder in the nose plays back the last minute of the flight.
- The opening. A new descent starts with a look at the wreck and three lines, then the camera comes home to the bridge. Any button cuts it short, and someone who joins a dig under way does not get it.
- **Six layers, each its own place.** A descent is now the Crust, then the Bloom, the Glass, the Sump and the Kiln in the order the planet's seed picks, then the Heart's layer (a descent grows by a layer for each new kind). Each has its own rock, its own paint (the ground atlas is repainted for the layer), its own glow, its own water and its own dark.
  - **The Bloom**: black loam and slate, caverns big enough for mushrooms the size of trees. A cap is a platform; chop the stem and the whole thing comes down. Fungus lines the walls and lights them teal.
  - **The Glass**: midnight slabs seamed with crystal, tall narrow rifts, spires on the floors and roofs, and geodes shut in the rock with shards inside. More glass crawlers sleep here.
  - **The Sump**: wet slate and silt, the caves half drowned. Its pools are two and a half times as deep as anywhere else and there are three times as many, with cave eels in them from the start and more sent when the drill is loud. A Drowned planet's Sump is only a little wetter, or there would be no air left in it.
  - **The Kiln**: black basalt seamed with ash, drifts of cinder, lava tubes, and lava lying in the low places, lighting its caves orange. The Rig and every tool run a little hotter here. Lava flows slowly, cooks a suit in about two seconds, and sets to rock where it meets water or foam (so a foam gun makes a bridge over it). None of it lies in the Rig's way down.
  - **The Heart's layer**: the planet's shell thins into flesh. It is soft, it bleeds where it is cut (and the blood stays on the walls), its veins throb with the heartbeat and the whole layer brightens with each beat. Ribs of bone arch over the heart, through the caves, and the drill jams on them.
- **Spore walkers** (the Bloom's own). Fat mushrooms on two legs that amble about the caves. One waddles up to the nearest miner, swells for a breath and bursts into a cloud: inside it a miner sees about as far as their own hands, and the suit's air goes three times as fast. Hitting one sets it off. Fire is the only clean answer: the plasma cutter or a charge kills a walker with no cloud and burns a cloud off.
- **Antibodies** (the Heart's layer's own). Pale three-pronged cells that float out of the flesh in a handful, more when the planet is angry. How far one notices a miner, and how fast it comes, is the planet's mood: an angry planet's come from far off, a kind planet's drift past and leave the crew alone (unless one of them is hurt: then every antibody near it comes for whoever is close). One that reaches a miner latches on, clamps shut, nips the suit once a second and slows them; three can hang on one miner. A roll or a kick throws them off, and anything that hurts one knocks it off (a crewmate's burner works, and never harms the miner under it). Killing one sours the planet like any kill.
- **Magma hounds** (the Kiln's own). Low, fast and burning: one prowls the tube floors until it sees a miner, then runs them down faster than a miner runs, hops what is in the way, leaps at anyone above it and bites (a roll dodges it). Running, it leaves embers that scorch the boots for a few seconds. Fire hardly touches one; foam freezes it solid and a boot or a jackhammer shatters it; water puts it out.
- **Cave eels** (the Sump's own, and a Drowned planet's pools). A few lurk in the deeper water, well apart. One goes for anyone in the water, and leaps out at anyone standing on the bank right above it (a roll dodges the bite). Out of the water it can't bite: it flops back toward the pool, and left high and dry it dies, so draining a pool is the clean way to deal with them.
- What turns up while the drill runs depends on the layer: rock-eaters everywhere, walkers in the Bloom, crawlers that heard the drill in the Glass and the Heart's layer.
- **The crew of the Lucky Strike.** Every miner plays one of seven people: Dutch Varga the foreman, Mo Okafor the driller, Pip Rasku the engineer, Juno Kale the scout, Doc Halloran the medic, Boom Santos the blaster, Ada Wren the geologist. Each has a face, a role, and a belt they start with (anyone can still swap tools at the locker). The roster is at the tool locker and in the pause menu, and opens by itself the first time someone plays. Nobody shares: pick a crewmate's character and the two of you trade places. Your browser remembers who you were and asks for them back next time, if they are free.
- **They talk.** Short speech bubbles over a miner's head, in that character's voice: Boom cheers a blast, Doc counts body bags, Mo talks to the drill, Ada apologises to the rock. They remark on ore, hauls, kills, knocks, deaths, fixes, each new layer and the heart. The host picks who speaks and which line, so the whole crew sees the same bubble. Whoever of the seven nobody is playing stays aboard and comes in on the radio. The gore and language switch tones their lines down too.
- **Slow machines keep time.** The game's clock used to stop at 50 ms a frame, so at 5 frames a second everything ran at a quarter speed (and a slow player walked slower than the rest). Now a slow frame is made up in up to 8 steps, with only the last one drawn.
- **What earlier crews left.** Eleven ships went down before the Lucky Strike. Each left a recording (or scratches in a wall), two to a layer, in a dry niche with what is left of whoever made it. The crews that got deepest are found deepest, the planet's seed picks which eight of the eleven a descent holds, and together they say what the planet is and why it pulls ships down. A recorder still calling pings quicker the closer a miner gets, and the hub gives the way to the nearest one nobody has played. Playing one counts for the whole crew.
- **The log book** (pause menu, or the hub's line): every recording this browser's crews have found, on any descent, to read again. The ones not found yet show as blanks.
- **The planet's mood**, from wrath to mercy. Every blast, every kill and every second of the drill at FULL sours it; twenty seconds without a blast or a kill brings it round a little. It sets the heartbeat's pace (a beat every 1.05 s in a fury, 1.9 s at peace) and how often things come for the drill (up to 40% sooner, or 60% later). POOP says when it turns, and the hub shows it as the PULSE. Every twelfth beat stumbles, whatever the mood.
- **Crew votes.** Every camp night the table has one thing to settle, two ways to go: burn the nest or drill round it, crack the dead crew's locker or leave it shut, patch the hull or reline the coolant, the wide gallery or the narrow crack. Most hands wins and the foreman (whoever plays Dutch, or the host) breaks a tie. The choice changes what the Rig carries down, how soon things come in the layer below, and the planet's mood.
- **Calls.** Once a layer, when the Rig is about two fifths of the way down, something comes up and the crew has 25 seconds to settle it: a fat vein, a dead rig in the rock, the planet singing a mayday, a stowaway in the hopper, a pocket of gas. A panel shows the two choices and the clock; a hand goes up with 1 or 2, the d-pad left or right, or a tap on the choice. Most hands wins, the foreman breaks a tie, and the choice acts at once: ore, fuel, hull, air, something coming for the drill, the planet's mood.
- **The crew's diary.** The host keeps what happens on a descent as it happens: who died and how (the first few of a layer), who found which recording, how every vote went, when the planet's mood turned, when the Rig overheated, who got left behind at a drop. It is the log book's second page, POOP reads from it at the camp table, and it rides in the save.
- **The rock heals.** What the crew digs, bores, cuts or blasts out of plain rock (not ore, crystal or ice: what was mined stays mined) grows back, a grain at a time and from the edges in, the way a scab closes: corners first, and now and then a bud on a flat wall, so even a straight tunnel open at both ends closes in the end. Rubble or water lying in a hole keeps that grain open for as long as it lies there. How soon and how fast is the planet's mood: in a fury a tunnel starts to close 40 seconds after it was dug, when it is only watching after a bit over three minutes, and a planet that has grown curious leaves the crew's tunnels open. Nothing grows back on top of a miner, a loose thing, the Rig, or anything the crew built, so a lamp or a ladder keeps a tunnel open.
- **A moment of one's own.** Each of the seven has one thing of their own on a descent, and it comes to whoever plays them when the conditions line up: Dutch aboard after the flight recorder has been played, Mo at the drill below the first layer, Pip beside what an earlier crew left, Juno a long way from the Rig, Doc standing still outside, Boom once the crew has found two recordings, Ada outside in the dark with her lamp off and nobody near. Only that miner sees it: a few lines and two choices (or "not now"). The rest of the crew hears only what the character says about it, if anything, and some choices are kept quiet. The choice moves the planet's mood, sometimes the Rig, goes in the diary, and is kept for the endings.
- The mood, the recordings found, the diary, the choices made and the last vote ride down with the Rig and are in the save.
- Still to come in this phase: the first guardian.

## Phase 2: the Rig

- The crew's drill ship, a cutaway hull stamped into the cave's grains: bridge, airlock, reactor, coolant and drill deck, with ladders between them, an airlock door on each side and a hatch in the roof. The drill grinds the rock under it a row at a time and the whole Rig sinks, leaving an open shaft behind.
- Keeping it alive: the reactor burns fuel (stoke it with ore from the hopper), the drill makes heat (the coolant loop holds it down and uses coolant; flush the valve to dump heat; ice refills the tanks), the breaker trips at full throttle (no lights, no air), hard rock jams the motor (kick it), and at 100 % heat the Rig shuts down and the hull takes a hit. Hull at zero: "The Rig is scrap."
- Packs and the chute: ore, ice and shards a miner touches go in their pack (8 chunks). Empty it down the airlock chute: ore to the hopper, ice to the coolant. The drill grinds up what is in its own way, but wastes most of it, so somebody has to go out and mine.
- Air: aboard, the suit breathes the Rig's air. Step out of a door and an air line clips on: a hose that wraps around the rock, pulls back at full stretch and can be unclipped. Off the line the suit has about 80 seconds.
- The hub: a strip at the top left with depth, the five vitals, the hopper and the top of POOP's to-do list; Tab (or the wall screen on the bridge) opens the full hub with a blueprint (rooms green, amber or red), the whole list and where everyone is. Arrows in the world point at what the list wants.
- The first creatures. Rock-eaters come for the noise of the drill: they burrow through anything, latch onto the hull and chew a hole in it (kill it with the burner through the hole or from outside, kick it off, then hold Use to patch). Frost mites sleep in the ice and swarm whoever has a lamp on (go dark, or boot them).
- The heart can only be fought once the Rig has drilled down to it (the final fight is under Phase 5 above).

## Phase 1: the dig

- One cave, made from the match seed: regolith, rock, bedrock, sand, ore, crystal, ice, water pools, boulders, a winding shaft with gaps, and the heartbeat chamber near the bottom.
- The ground is fine grains of rock, 4 pixels each. The burner burns it away a grain at a time; a jackhammer takes round bites and its chips land as loose rubble that falls and piles up; rock cut loose caves in, sand slides, water flows and finds its level. The host runs those rules and sends the grains that change.
- Hi-bit pixel lighting: every pixel has a height, the light pass turns it into a normal, lights it from a per-tile light map with shadows (helmet lamp cones that follow your aim, crystals, ore, the heart, the Rig's lamps, the sky), then cuts it into bands with a dither.
- One miner each: run, jump, climb walls with the suit's claws (hold toward the wall and up), ladders, wall-jump, swim, fall damage, the burner (hold to burn a tunnel the way you aim), the kick (boulders, ore, your friends, a jammed motor, the heart) and the lamp.
- The suit: falls, rubble, boulders, running out of air and the drill break it. A dead miner is a ghost: it flies through rock, sees what is alive and what is hidden, can still work the Rig's buttons, and comes back to life after a few seconds aboard (left alone, the Rig pulls it home); the medic can raise one where it is. Being aboard patches you up. Pixel gore and POOP's foul mouth, with a "mild" switch in the pause menu.

## Controls

| | Mouse and keyboard | Controller | Phone |
| --- | --- | --- | --- |
| Move / climb | A D, W S on a ladder, hold W on a wall | Left stick | Left thumb |
| Aim | Mouse | Right stick (else the left stick, else facing) | The stick direction |
| Dig, or use the tool in your hands | Left click (hold), or J | RT | DIG |
| Swap tool (burner, belt 1, belt 2) | R | RB | TOOL |
| Build (ladder, brace, lamp, air pod, put away) | B | LB | BUILD |
| Use (stations, the tool locker) | E (hold at the reactor and at a hull breach) | B | USE |
| Kick | Right click, or Q | X | KICK |
| Dodge roll | Shift | Left stick pressed in (L3) | ROLL |
| Jump | Space | A | JUMP |
| Lamp | F | Y | LAMP |
| Special move (once its skill is learned) | G | LT | A button named for the move |
| Hub | Tab, or H | View | HUB |
| Pause | Esc | Menu | |

## Commands

```bash
npm install
npm run dev     # http://localhost:8080 ; add ?net=local to play a room across tabs with no internet
npm run build   # dist/index.html + dist/assets/
npm test        # build, then a headless crew of 7 (keyboard, controller, phone) checking the whole descent: 359 checks
```

Test switches: `?nosplash=1`, `?test=1` (no sounds or music, no opening; add `?intro=1` to see the opening anyway), `?net=local`, `?autohost=1`, `?room=CODE&autojoin=1`, `?name=Ana`, `?turn=off`, `?layers=N` (how many layers in a descent; the crew test runs 2: the Crust and the Heart's), `?seed=N` (the same planet every time).
`?draw=N` (tests only) draws the picture on every Nth frame: seven software-drawn pages are most of a test machine's work.
The crew test plays a new planet each run and prints its seed; `TEST_SEED=N npm test` plays that planet again. `TEST_SLOW=3` stretches its waits for a slow machine.
In the console: `KR` is the game (`KR.w` the world, `KR.rig` the Rig, `KR.me` your miner, `KR.view` the renderer; `KR.rigSet({ fuel: 0.1 })` sets the Rig's numbers on the host; `KR.setBelt('grapple', 'foam')` and `KR.hold(1)` change your tools; `KR.boom(x, y)` sets a blast off; `KR.givePack(id, [ore, ice, crystal])` fills a pack; `KR.buildMode(0)` opens the build kit; `KR.spawnEnt('crawler', x, y)` and `KR.noise(x, y, r)` wake things up; `KR.openCast(true)` opens the roster, `KR.pickCrew('boom')` picks, `KR.bark(id, 'blast')` and `KR.radio('hi')` make the crew talk; `KR.givePoints(3)` on the host hands every character skill points, `KR.openSkills(true)` opens the skills screen, `KR.buySkill('m-b1')` learns one and `KR.useAct()` makes your special move), `KIT` the kit.

## Where things are

| File | What |
| --- | --- |
| `src/game.js` | The game: actions, players, the host's rules (digging, kicks, packs, stations, hurting, the heart), air lines, effects, drawing the Rig's fittings |
| `src/kr/rig.js` | The Rig: its floor plan, stations, the rules for fuel, heat, coolant, air, hull and the drill, stamping the hull into the grains, the crystal plug and the falling glass's numbers (`SHAT`), POOP's to-do list |
| `src/kr/hub.js` | The hub: the strip and the big screen |
| `src/kr/poop.js` | POOP's lines, and the mild versions |
| `src/kr/tools.js` | The tool belt: the seven tools, and what the host makes of each (bores, cuts, charges and blasts, foam, launched chunks, the hook) |
| `src/kr/build.js` | Building: where a ladder, brace, lamp or air pod may go, what it costs, and what takes it down again |
| `src/kr/camp.js` | The camp night screen (the galley, POOP's read-back, the crew vote, the dinner vote, the toasts), the meals and what they do |
| `src/kr/save.js` | The saved descent: in the host's browser, and as a file |
| `src/kr/skills.js` | Skills: the seven trees, the special moves, points, and the sums that turn what a character has learned into their numbers and the crew's |
| `src/kr/mastery.js` | Tool mastery: what each rank of each tool takes and does, and the check on a saved count |
| `src/kr/combos.js` | Team combos: the six, what each is worth, and the check on a saved count |
| `src/kr/relics.js` | The eight relics, their numbers, which layer's vault holds which, and checking who holds what |
| `src/kr/tutorial.js` | The team tutorial: POOP's briefing pages (written for the device in hand) and the first shift's jobs |
| `src/kr/story.js` | The story's parts: the recordings earlier crews left and which layer holds which, the log book, the planet's mood and what it does, the crew votes at camp, the calls in the middle of a layer, the diary's rules, each character's own moment |
| `src/kr/critters.js` | The creatures' rules (host): rock-eaters, frost mites, glass crawlers (and what they can hear), spore walkers, antibodies, cave eels, what the director sends in each layer, the Queen's own rules and numbers, and the Broodmother's numbers |
| `src/kr/crew.js` | The seven of the crew: roles, starting belts, what each of them says, and their faces (drawn in code) |
| `src/kr/biome.js` | The kinds of layer: the order a seed puts them in, and each one's name, palettes, light, water and creatures |
| `src/kr/world.js` | The world of grains: materials, the seeded cave and its set pieces (the wreck, the Queen's nest, the Broodmother's garden, the Glass's last hall, the Furnace Gate, the relics' vaults), the burner, bites, cave-ins, falling rubble and water, sending grains |
| `src/kr/render.js` | The GPU passes (world, sprites, light, blit) and the CPU light map |
| `src/kr/art.js` | Rock textures and sprites drawn in code, with heights |
| `src/kr/miner.js` | A miner's body against the grains: run, jump, climb, ladders, swim, getting buried |
| `src/game.css` | The game's page bits on top of the kit's look |
| `src/kit/` | The shared studio kit (fixes go back to nunchuck-kit) |
