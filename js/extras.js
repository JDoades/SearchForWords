// What the other types of puzzle are made from: clues, pictures and messages.
// The same rule as words.js: add groups with a start date, don't change old ones.

const read = (all) => Object.entries(all).map(([id, [head, text]]) => {
  const [title, since = ''] = head.split('|');
  const pairs = text.trim().split(/\s*[;\n]\s*/).map((x) => { const at = x.indexOf('='); return [x.slice(0, at).trim().toUpperCase(), x.slice(at + 1).trim()]; });
  return { id, title, since, words: pairs.map((p) => p[0]), by: Object.fromEntries(pairs) };
});

/** `by` gives the clue for each word. */
export const CLUES = read({
  creatures: ['Creatures', `dog=Man’s best friend; cat=Has nine lives, they say; lion=King of the jungle; giraffe=Tallest animal of all; elephant=Never forgets; penguin=A bird that swims but can’t fly
    owl=Hoots at night; bee=Makes honey; frog=Once a tadpole; camel=Has a hump, or two; zebra=Wears black and white stripes; kangaroo=Carries a baby in its pouch; tortoise=Beat the hare in the race
    spider=Spins a web; squirrel=Buries nuts for winter; hedgehog=Prickly garden visitor; parrot=Might repeat what you say; octopus=Eight arms and no bones; cow=Gives us milk; butterfly=Once a caterpillar; monkey=Loves a banana, in cartoons
    snail=Carries its home on its back; crocodile=Snaps, and never smiles at you; rabbit=Lives in a warren; panda=Eats bamboo all day; whale=Biggest thing in the sea; bat=Sleeps upside down; peacock=Shows off its tail`],
  larder: ['In the larder', `bread=Sliced for toast; honey=Bees make it; cheese=Mice are said to love it; carrot=Orange, and good for your eyes; banana=Yellow, and comes in a bunch; onion=Makes you cry; egg=Comes boiled, fried or scrambled
    butter=Spread on toast; sugar=Sweetens your tea; pizza=Round, from Italy, cut in slices; apple=One a day keeps the doctor away; lemon=Yellow and very sour; chips=Go with fish; soup=Eaten with a spoon from a bowl; milk=Goes on your cereal
    chocolate=Made from cocoa beans; pumpkin=Carved at Halloween; porridge=The three bears had some; sausage=Goes with mash; grapes=Wine is made from them; mushroom=A toadstool’s tasty cousin; garlic=Keeps vampires away; pepper=Salt’s partner
    jam=Goes on a scone with cream; rice=Eaten with a curry; coconut=Hairy prize at the fair; popcorn=A cinema snack; trifle=Pudding with sponge and custard`],
  homely: ['Around the home', `door=You knock on it; window=You look out of it; clock=Has hands but can’t clap; kettle=Boils water for tea; mirror=Shows you yourself; pillow=Your head’s place at night; ladder=Has rungs to climb; umbrella=Keeps the rain off
    scissors=Two blades for cutting; candle=Has a wick and a flame; stairs=You climb these to bed; carpet=Soft floor covering; fridge=Keeps food cold; towel=Dries you after a bath; lamp=Lights up a room; key=Opens a lock; chair=You sit on it
    broom=Sweeps the floor; oven=Bakes a cake; bed=Where you sleep; sofa=Seat for two or three; toothbrush=You use it morning and night; chimney=Father Christmas’s way in; curtains=You draw them, but not with a pencil; blanket=Keeps you warm in bed
    bookcase=Shelves full of stories; doorbell=Goes ding-dong; bucket=A mop’s best friend`],
  skies: ['Look up', `moon=Lights up the night; sun=Rises in the east; star=Twinkles at night; rainbow=Seven colours after the rain; cloud=White and fluffy, or grey and wet; thunder=Comes after lightning; snow=Falls in flakes; kite=Flies on a string
    rocket=Takes you into space; balloon=Goes pop; aeroplane=Flies you on holiday; eagle=A huge bird of prey; planet=Earth is one; wind=Blows the leaves about; helicopter=Has blades on top; comet=Has a tail but isn’t an animal; parachute=You hope it opens
    astronaut=Works in space; saturn=The planet with the rings; mars=The red planet; satellite=Goes round the Earth; fog=Hard to see through; hail=Little balls of ice; firework=Lights up Bonfire Night; dragon=Breathes fire; owl=Flies at night; telescope=For looking at stars; jupiter=The biggest planet`],
  jobs: ['Who am I?', `baker=I make the bread; doctor=I make you better; teacher=I take the register; farmer=I drive a tractor; pilot=I fly planes; chef=I cook in a restaurant; plumber=I mend your pipes; dentist=I look after your teeth
    clown=I have a big red nose; judge=I send people to prison; postman=I bring the letters; vet=I treat poorly pets; artist=I paint pictures; barber=I cut men’s hair; sailor=I work on a ship; builder=I put up houses; butcher=I sell meat
    author=I write books; librarian=I look after books; astronaut=I float about at work; firefighter=I put out flames; magician=I pull rabbits from hats; referee=I blow the whistle; optician=I test your eyes; mechanic=I mend cars; gardener=I mow the lawn; florist=I sell flowers; king=I wear a crown`],
  places: ['On the map', `london=Home of Big Ben; paris=Home of the Eiffel Tower; egypt=Home of the pyramids; italy=The country shaped like a boot; wales=Its flag has a dragon; scotland=Loch Ness is here; ireland=The Emerald Isle; australia=Down under
    rome=Not built in a day; venice=Has canals for streets; china=Has a very long wall; japan=Where sushi comes from; spain=Madrid is its capital; everest=The highest mountain; africa=Where wild lions live; india=The Taj Mahal is here; iceland=Volcanoes and hot springs
    canada=Has a maple leaf on its flag; brazil=Rio is here; greece=Athens is its capital; york=A city with a famous Minster; bath=A city you can wash in; oxford=A city with old colleges; liverpool=Where the Beatles came from; blackpool=Has a tower and lights
    antarctica=Coldest place on Earth; thames=London’s river; stonehenge=Ancient ring of big stones`],
  playtime: ['Playtime', `chess=Ends in checkmate; tennis=Love means nothing in this; football=Eleven a side; swing=Goes back and forth in the park; slide=Climb up, whizz down; jigsaw=Lots of pieces make a picture; dominoes=Tiles with spots on; marbles=Little glass balls
    snooker=Pot the red, then the black; darts=Aim for the bullseye; bingo=Shout it when you’ve a full house; skipping=Jumping over a rope; cricket=Played with a bat and stumps; golf=Eighteen holes; dice=Cubes with spots; snap=Shout it when two cards match
    hopscotch=Hop along the chalk squares; teddy=A bear to cuddle; robot=A metal person; trampoline=Bouncy; bicycle=Two wheels and pedals; conkers=Autumn game with string; sandpit=Dig here with a spade; seesaw=Up and down with a friend; yoyo=Goes up and down on a string; crossword=Clues across and down; hoop=Spin it round your middle; skateboard=Four wheels and no handlebars`],
  wardrobe: ['The wardrobe', `hat=Goes on your head; socks=Come in pairs, until washday; scarf=Goes round your neck; gloves=Keep your fingers warm; belt=Holds your trousers up; shoes=Have tongues and laces; tie=Knotted at the collar; pyjamas=Worn in bed
    slippers=Comfy shoes for indoors; wellies=For jumping in puddles; coat=Put it on to go out; button=Goes through a hole; kilt=A Scotsman’s tartan; crown=Worn by a king; apron=Worn by a cook; jumper=Granny might knit one; ring=Goes on a finger; helmet=Wear one on your bike
    dress=Worn by a bride; pocket=Somewhere for your hanky; zip=Does up your trousers; shorts=Trousers for summer; mask=Hides your face; watch=Tells the time on your wrist; glasses=Help you see; mittens=Gloves with no fingers; necklace=A string of pearls, say; sandals=Open shoes for summer`],
  tales: ['Once upon a time', `cinderella=Lost a glass slipper; dragon=Breathes fire; witch=Rides a broomstick; wolf=Huffed and puffed; giant=Lived up the beanstalk; mermaid=Half girl, half fish; prince=Might once have been a frog; castle=Has a moat and drawbridge
    troll=Lived under the bridge; pirate=Says “Ooh arr”; ghost=Says “Boo!”; genie=Lives in a lamp; unicorn=A horse with one horn; sleigh=Santa’s ride; aladdin=Rubbed a magic lamp; rapunzel=Let down her long hair; pinocchio=His nose grew when he lied
    goldilocks=Ate the bears’ porridge; vampire=Afraid of garlic; wand=Waved by a wizard; gingerbread=The house Hansel found was made of it; crown=Fits a king; treasure=X marks the spot; porridge=Too hot, too cold, just right; sword=King Arthur pulled one from a stone; elf=Makes toys for Santa; crocodile=Swallowed a clock, and Hook’s hand; beanstalk=Jack climbed it`],
  seasons: ['Through the year', `easter=When we eat chocolate eggs; christmas=Comes on December 25th; snowman=Has a carrot for a nose; holly=Prickly, with red berries; turkey=Christmas dinner bird; lamb=Born in spring; pancake=Tossed on Shrove Tuesday; conker=Falls from a horse chestnut
    bonfire=Lit on November 5th; santa=Comes down the chimney; february=The shortest month; sunburn=Too long on the beach; daffodil=Yellow spring flower; harvest=When the crops come in; icicle=Hangs from the roof when it’s cold; reindeer=Rudolph is one; cracker=Has a hat and a bad joke
    leaves=Fall in autumn; sandcastle=Built with a bucket; valentine=A card for your sweetheart; august=The month before September; frost=Jack’s chilly surname; barbecue=Cooking outside in summer; tinsel=Shiny, and on the tree; tadpole=Will be a frog by summer; scarf=Wound round your neck in winter; robin=The bird on Christmas cards; picnic=Lunch on a blanket`],
  opposites: ['Opposites', `hot=Not cold; night=Not day; black=Not white; empty=Not full; slow=Not fast; soft=Not hard; young=Not old; happy=Not sad; heavy=Not light; loud=Not quiet; clean=Not dirty; early=Not late; asleep=Not awake; cheap=Not expensive; thick=Not thin
    rough=Not smooth; wet=Not dry; weak=Not strong; right=Not wrong; sweet=Not sour; narrow=Not wide; ancient=Not modern; friend=Not an enemy; shallow=Not deep; straight=Not bent; difficult=Not easy; brave=Not cowardly; winter=Not summer; north=Not south; rich=Not poor`],
  green: ['In the garden', `rose=Smells sweet but has thorns; daisy=Make a chain of these; tulip=Holland’s famous flower; sunflower=Tall, yellow and full of seeds; worm=Wriggles through the soil; spade=For digging; gnome=Little man by the pond; hedge=A wall made of leaves
    oak=Grows from an acorn; ivy=Climbs up walls; lawn=Needs mowing; nettle=Stings your legs; seed=Plant it and wait; pond=Home for frogs and goldfish; shed=Where the mower lives; dandelion=Blow it to tell the time; ladybird=Red with black spots; tomato=A fruit most think is a veg
    poppy=Red flower of remembrance; hose=Waters the garden; bluebell=Carpets the woods in May; snowdrop=First white flower of the year; robin=Garden bird with a red breast; bench=Somewhere to sit outside; greenhouse=A glass home for plants; scarecrow=Made of straw to frighten birds; petal=She loves me, she loves me not; rake=Gathers up leaves`],
  body: ['From head to toe', `nose=It runs, but has no legs; teeth=Brush them twice a day; heart=It beats all day long; elbow=The bend in your arm; knee=The bend in your leg; brain=You think with it; tongue=You taste with it; thumb=The odd one out on your hand; ears=You hear with them
    hair=Grows on your head; skeleton=All your bones together; shoulder=Shrug this; toes=Ten of them, on your feet; stomach=Rumbles when you’re hungry; eyebrow=Raise one if you’re surprised; chin=Where a beard grows; wrist=Where your watch goes; ankle=Joins your foot to your leg
    freckles=Spots that come out in the sun; muscle=Gets bigger at the gym; blood=Red, and pumped round you; neck=A giraffe has a long one; lungs=You breathe with these; dimple=Appears when you smile; moustache=Hair on your top lip; finger=Point with this; spine=Runs down your back; smile=Cheese brings one on`],
  machines: ['How it works', `train=Runs on rails; tractor=Pulls a plough; computer=Has a mouse but no cat; telephone=It rings; camera=Takes your picture; bus=Double decker, sometimes; ambulance=Rushes you to hospital; lift=Goes up and down all day; submarine=A boat that goes under
    digger=Makes big holes; piano=Has black and white keys; radio=You listen to it; torch=Makes light in the dark; calculator=Does your sums; escalator=Stairs that move; lawnmower=Cuts the grass; television=You watch it from the sofa; battery=Gives a toy its power; toaster=Bread pops out of it
    compass=Always points north; anchor=Stops a ship drifting; hammer=Hits nails; magnet=Sticks to the fridge; ferry=Takes cars across the sea; tandem=A bike for two; lighthouse=Warns ships of the rocks; hairdryer=Blows hot air; microwave=Goes ping`],
});

/** `by` gives the picture for each word. */
export const PICTURES = read({
  critters: ['Animals', `dog=🐶;cat=🐱;mouse=🐭;rabbit=🐰;fox=🦊;bear=🐻;panda=🐼;koala=🐨;tiger=🐯;lion=🦁;cow=🐮;pig=🐷;frog=🐸;monkey=🐵;chick=🐤;penguin=🐧;owl=🦉;bat=🦇;wolf=🐺;unicorn=🦄;bee=🐝;snail=🐌;butterfly=🦋;ladybird=🐞;ant=🐜;spider=🕷️;tortoise=🐢;snake=🐍;octopus=🐙;crab=🦀;whale=🐳;dolphin=🐬;shark=🦈;crocodile=🐊;zebra=🦓;gorilla=🦍;elephant=🐘;camel=🐫;giraffe=🦒;kangaroo=🦘;hedgehog=🦔;peacock=🦚;swan=🦢;flamingo=🦩;squirrel=🐿️;turkey=🦃`],
  nosh: ['Food and drink', `apple=🍎;pear=🍐;orange=🍊;lemon=🍋;banana=🍌;watermelon=🍉;grapes=🍇;strawberry=🍓;cherries=🍒;peach=🍑;pineapple=🍍;coconut=🥥;tomato=🍅;avocado=🥑;broccoli=🥦;carrot=🥕;sweetcorn=🌽;onion=🧅;potato=🥔;mushroom=🍄;bread=🍞;croissant=🥐;pretzel=🥨;cheese=🧀;egg=🥚;bacon=🥓;burger=🍔;chips=🍟;pizza=🍕;hotdog=🌭;sandwich=🥪;taco=🌮;popcorn=🍿;sushi=🍣;lolly=🍭;doughnut=🍩;biscuit=🍪;cake=🎂;chocolate=🍫;honey=🍯;milk=🥛;tea=☕;pie=🥧;cupcake=🧁`],
  outside: ['Out and about', `car=🚗;taxi=🚕;bus=🚌;tractor=🚜;bicycle=🚲;train=🚂;rocket=🚀;helicopter=🚁;aeroplane=✈️;boat=⛵;anchor=⚓;ambulance=🚑;lorry=🚚;scooter=🛴;tent=⛺;castle=🏰;volcano=🌋;mountain=⛰️;beach=🏖️;island=🏝️;bridge=🌉;church=⛪;school=🏫;hospital=🏥;house=🏠;fountain=⛲;statue=🗽;stadium=🏟️;circus=🎪;carousel=🎠;map=🗺️;compass=🧭;suitcase=🧳;umbrella=☂️;postbox=📮;canoe=🛶`],
  sky: ['Nature', `sun=☀️;moon=🌙;star=⭐;cloud=☁️;rain=🌧️;snow=❄️;rainbow=🌈;lightning=⚡;fire=🔥;wave=🌊;tornado=🌪️;planet=🪐;earth=🌍;comet=☄️;tree=🌳;palm=🌴;cactus=🌵;leaf=🍃;clover=🍀;tulip=🌷;rose=🌹;sunflower=🌻;blossom=🌸;mushroom=🍄;feather=🪶;shell=🐚;snowman=⛄;droplet=💧;maple=🍁;wheat=🌾;herb=🌿;rock=🪨;dove=🕊️;eagle=🦅;turtle=🐢;fish=🐟`],
  things: ['Bits and bobs', `book=📖;key=🔑;clock=⏰;candle=🕯️;lamp=💡;scissors=✂️;pencil=✏️;crayon=🖍️;brush=🖌️;hammer=🔨;magnet=🧲;torch=🔦;camera=📷;telephone=☎️;television=📺;radio=📻;computer=💻;envelope=✉️;present=🎁;balloon=🎈;teddy=🧸;bed=🛏️;sofa=🛋️;chair=🪑;door=🚪;bath=🛁;soap=🧼;toilet=🚽;ladder=🪜;bell=🔔;crown=👑;ring=💍;glasses=👓;umbrella=☂️;money=💰;trophy=🏆;telescope=🔭;microscope=🔬;basket=🧺;bin=🗑️`],
  fun: ['Fun and games', `football=⚽;basketball=🏀;tennis=🎾;rugby=🏉;bowling=🎳;golf=⛳;darts=🎯;dice=🎲;kite=🪁;jigsaw=🧩;guitar=🎸;piano=🎹;drum=🥁;violin=🎻;trumpet=🎺;microphone=🎤;medal=🏅;ghost=👻;robot=🤖;alien=👽;clown=🤡;pumpkin=🎃;dinosaur=🦖;dragon=🐉;mermaid=🧜‍♀️;vampire=🧛;fairy=🧚;skeleton=💀;pirate=🏴‍☠️;ninja=🥷;firework=🎆;party=🎉;puppet=🎎;skateboard=🛹;boxing=🥊;chess=♟️;magic=🪄;cinema=🎬`],
  attire: ['Getting dressed', `shirt=👕;jeans=👖;dress=👗;shoe=👞;trainer=👟;sandal=👡;boot=👢;sock=🧦;coat=🧥;scarf=🧣;gloves=🧤;hat=👒;cap=🧢;crown=👑;ring=💍;glasses=👓;goggles=🥽;handbag=👜;purse=👛;rucksack=🎒;watch=⌚;tie=👔;shorts=🩳;bikini=👙;kimono=👘;sari=🥻;helmet=⛑️;umbrella=🌂;lipstick=💄;ribbon=🎀;button=🔘;gem=💎;swimsuit=🩱;slipper=🥿`],
});

/** The letters left over in a Secret puzzle: [what it answers, what they spell]. */
export const JOKES = `What do you call a bear with no teeth?=A gummy bear
What’s orange and sounds like a parrot?=A carrot
What do you call a fly with no wings?=A walk
What do you get if you cross a snowman and a vampire?=Frostbite
What do you call a fish with no eyes?=A fsh
Why did the scarecrow win a prize?=He was outstanding in his field
What do you call a sleeping bull?=A bulldozer
What do sea monsters eat?=Fish and ships
Why can’t a bicycle stand up?=It’s two tired
What kind of key opens a banana?=A monkey
What do you call a deer with no eyes?=No idea
What’s brown and sticky?=A stick
Why did the banana go to the doctor?=It wasn’t peeling well
What do you call cheese that isn’t yours?=Nacho cheese
What do you get if you cross a sheep and a kangaroo?=A woolly jumper
How do you make an octopus laugh?=Ten tickles
What do you call an alligator in a vest?=An investigator
Why are pirates called pirates?=Because they arrr
What lies at the bottom of the sea and shakes?=A nervous wreck
What do you call a dinosaur that’s asleep?=A dino snore
What’s a cat’s favourite colour?=Purple
What do you call a man with a spade on his head?=Doug
What do you call a man with a seagull on his head?=Cliff
What did the sea say to the beach?=Nothing it just waved
Why did the golfer wear two pairs of trousers?=In case he got a hole in one
How do you organise a space party?=You planet
What do you call a pig that does karate?=A pork chop
Why don’t eggs tell jokes?=They’d crack each other up
What do elves learn at school?=The elfabet
What do you call a snowman with a tan?=A puddle
What’s the best thing about Switzerland?=The flag is a big plus
Why did the bee get married?=He found his honey
What do you call a cow with no legs?=Ground beef
What do you call a cow that eats your grass?=A lawn mooer
Where do cows go on a Friday night?=To the moovies
What did one wall say to the other?=I’ll meet you at the corner
What did the left eye say to the right eye?=Something between us smells
What time is it when an elephant sits on your fence?=Time to get a new fence
Why did the tomato blush?=It saw the salad dressing
What do you call a boomerang that won’t come back?=A stick
What has four wheels and flies?=A bin lorry
How does the moon cut his hair?=Eclipse it
What do you call a dog magician?=A labracadabrador
Why did the biscuit go to hospital?=It felt crummy
What’s a vampire’s favourite fruit?=A nectarine
What kind of music do mummies like?=Wrap music
Why are ghosts such bad liars?=You can see right through them
What’s a tree’s favourite drink?=Root beer
How do trees get online?=They log in
What did the big flower say to the little flower?=Hello bud
What gets wetter the more it dries?=A towel
What has hands but can’t clap?=A clock
What goes up but never comes down?=Your age
What has a neck but no head?=A bottle
What can you catch but never throw?=A cold
What has keys but opens no doors?=A piano
What has teeth but can’t bite?=A comb
What’s full of holes but still holds water?=A sponge
What belongs to you but others use it more?=Your name
What runs but never walks?=Water from a tap
What can travel the world while staying in a corner?=A stamp
What building has the most stories?=The library
What word is always spelled incorrectly?=Incorrectly
What begins with T, ends with T and has T in it?=A teapot
What five letter word gets shorter if you add two letters?=Short
What invention lets you look right through a wall?=A window
What’s easy to get into but hard to get out of?=Trouble
Why did the chicken cross the playground?=To get to the other slide
What do you call a train that sneezes?=Achoo choo train
What do you give a sick lemon?=Lemon aid
Why did the computer go to the doctor?=It had a virus
Why was six afraid of seven?=Because seven eight nine
What do you call a number that can’t keep still?=A roamin numeral
Why was the maths book sad?=It had too many problems
What did zero say to eight?=Nice belt
What’s a snake’s favourite subject?=Hisstory
What do you call two birds in love?=Tweethearts
Why do birds fly south in winter?=It’s too far to walk
What do you call an owl that does magic?=Hoodini
What do you get from a pampered cow?=Spoiled milk
How do you stop a bull from charging?=Take away its phone
Where do sheep go for a haircut?=The baa baas
Why do seagulls fly over the sea?=If they flew over the bay they’d be bagels
What do you call a pony with a sore throat?=A little hoarse
What do you call a lazy kangaroo?=A pouch potato
Why couldn’t the leopard play hide and seek?=He was always spotted
What do you call a donkey with three legs?=A wonkey
What’s a frog’s favourite drink?=Croaka cola
Why are frogs always happy?=They eat whatever bugs them
What do you call a rabbit with fleas?=Bugs bunny
How does a penguin build its house?=Igloos it together
Why don’t penguins like talking to strangers?=They can’t break the ice
What do snowmen have for breakfast?=Snowflakes
What do you get if you cross a robber and cement?=A hardened criminal
What do you call Santa’s helpers?=Subordinate clauses
What’s the most popular Christmas wine?=I don’t like sprouts
What did Adam say the day before Christmas?=It’s Christmas Eve
Who delivers presents to baby sharks?=Santa jaws
Why did the turkey join the band?=It had the drumsticks
What do you call an old snowman?=Water
Why did the skeleton not go to the ball?=He had no body to go with
What room does a ghost not need?=A living room
What’s a witch’s favourite lesson?=Spelling
What do you call a wizard from outer space?=A flying sorcerer
Why did the teacher wear sunglasses?=Her class was so bright
Why did the boy eat his homework?=The teacher said it was a piece of cake
What did the policeman say to his tummy?=You’re under a vest
Why did the picture go to prison?=It was framed
What did the traffic light say to the car?=Don’t look I’m changing
What do you call a shoe made from a banana?=A slipper
Why did the man run round his bed?=To catch up on his sleep
What did the hat say to the scarf?=You hang around I’ll go on ahead
How do you make a tissue dance?=Put a little boogie in it
What do you call a factory that makes good things?=A satisfactory
Why couldn’t the pirate play cards?=He was standing on the deck
What do you call a line of men waiting for a haircut?=A barbecue
Why did the coffee call the police?=It got mugged
What do you call a sad strawberry?=A blueberry
What do you call a fake noodle?=An impasta
Why did the grape stop in the road?=It ran out of juice
What’s the fastest cake in the world?=Scone
What do you call a fairy who won’t wash?=Stinkerbell
How do you know carrots are good for your eyes?=Ever seen a rabbit in glasses`.split('\n').map((x) => { const at = x.indexOf('='); return [x.slice(0, at), x.slice(at + 1)]; });

export const SAYINGS = `A stitch in time saves nine
Many hands make light work
Too many cooks spoil the broth
The early bird catches the worm
Every cloud has a silver lining
Don’t count your chickens before they hatch
You can’t teach an old dog new tricks
A bird in the hand is worth two in the bush
Actions speak louder than words
All that glitters is not gold
Better late than never
Rome wasn’t built in a day
When in Rome do as the Romans do
Two heads are better than one
Practice makes perfect
Look before you leap
A watched pot never boils
The grass is always greener on the other side
Absence makes the heart grow fonder
An apple a day keeps the doctor away
Don’t put all your eggs in one basket
You can lead a horse to water but you can’t make it drink
A picture is worth a thousand words
Birds of a feather flock together
Curiosity killed the cat
Laughter is the best medicine
Never look a gift horse in the mouth
There’s no place like home
When the cat’s away the mice will play
Where there’s a will there’s a way
You can’t judge a book by its cover
Great oaks from little acorns grow
Out of sight out of mind
A problem shared is a problem halved
It never rains but it pours
Let sleeping dogs lie
Strike while the iron is hot
The proof of the pudding is in the eating
A rolling stone gathers no moss
Good things come to those who wait
Red sky at night shepherd’s delight
Ne’er cast a clout till May be out
Don’t cry over spilt milk
Early to bed and early to rise makes you healthy and wise
A journey of a thousand miles begins with a single step
If at first you don’t succeed try try again
Least said soonest mended
Make hay while the sun shines
Honesty is the best policy
Easy come easy go
Slow and steady wins the race
Take care of the pennies and the pounds will look after themselves
People who live in glass houses shouldn’t throw stones
The best things in life are free
You can’t have your cake and eat it
Don’t judge a man until you’ve walked a mile in his shoes
What goes around comes around
If you can’t stand the heat get out of the kitchen
Always look on the bright side of life
A smile costs nothing but gives a lot
The darkest hour is just before the dawn
Mighty rivers start as tiny streams
Tomorrow is another day so sleep well tonight
A cup of tea makes everything better`.split('\n').map((s) => ['An old saying', s]);
