// Reading comprehension passages for the Iowa Assessments practice app.
// Each passage has an id, title, the passage text (paragraphs separated by
// "\n\n"), and a list of questions. A passage can mix two question types:
//   - Multiple choice: { prompt, choices (4 options, choices[0] correct),
//     answerIndex: 0 }, matching the words.js/math.js convention.
//   - Short answer: { prompt, sampleAnswer } with NO choices/answerIndex.
//     sampleAnswer is a model answer broken into the four RACE parts
//     { restate, answer, cite, explain } — app.js renders four labeled
//     textareas (enforcing the RACE strategy: Restate, Answer, Cite
//     evidence, Explain) instead of multiple-choice buttons, and reveals
//     the model answer after Jayden writes his own so he can self-check it.
//
// "out-of-the-dust-1" is transcribed from the class's "Out of the Dust
// Comprehension Assessment 1 (Pgs. 3 - 51)" Microsoft Form (22 multiple-
// choice questions; the form's "Name" field is left out). Jayden answers
// from having read pages 3-51 of Karen Hesse's novel — there is no excerpt.
// The answer keys are our own reading of the book, not the teacher's key.
// "out-of-the-dust-2" is transcribed the same way from photos of the
// "Out of the Dust Comprehension Assessment, Pages 55 - 149" form (30
// questions after "Name"). Q2's correct choice ("free from germs") was
// cut off in the photos and was added by us. Options that referred to
// letters ("both A and C", "Neither A nor C") were reworded, since
// choices are shuffled.
//
// "All of the above" options are worded "All of these" because app.js
// shuffles choice order.

window.READING_PASSAGES = [
  {
    id: "out-of-the-dust-1",
    title: "Out of the Dust — Comprehension Check 1 (Pages 3–51)",
    text: [
      "This practice set covers pages 3–51 of Out of the Dust by Karen Hesse. There is no passage to reread — answer each question using what you remember from the book.",
      "Read every choice before you pick one. Many questions ask what the author means or wants you to infer, so think about the feeling or idea behind the words, not just what they say on the surface."
    ].join("\n\n"),
    questions: [
      {
        prompt: "When Billie Jo explains she has \"a hunger for playing fierce piano,\" she means...",
        choices: [
          "she strives to be an amazing pianist.",
          "she plays so long each time she forgets to eat.",
          "she wants a piano in her home, but the family can't afford one.",
          "she only likes playing loud and emotional songs on the piano."
        ],
        answerIndex: 0
      },
      {
        prompt: "What does the author mean when Billie Jo states \"I can handle myself most everywhere [Daddy] puts me\"?",
        choices: [
          "Billie Jo can complete almost any task Mr. Kelby asks her to complete.",
          "Mr. Kelby often leaves Billie Jo to fend for herself.",
          "Mr. Kelby often asks Billie Jo to fix small things around the house.",
          "Billie Jo does not think her father feels she is capable."
        ],
        answerIndex: 0
      },
      {
        prompt: "When the author writes that \"Mr. Noble got himself worked up about the damage done to his crop by jacks,\" what did she mean?",
        choices: [
          "Mr. Noble got upset when jackrabbits ruined his crops.",
          "Mr. Noble works hard to raise jackrabbits.",
          "Mr. Noble works hard to plant crops on his farm.",
          "Mr. Noble got upset when crops poisoned his jackrabbits."
        ],
        answerIndex: 0
      },
      {
        prompt: "Which example from the text does Billie Jo give as a positive outcome of the rabbit hunts?",
        choices: [
          "\"They went to families that needed the meat.\"",
          "\"If we keep plowing under the stuff they ought to be eating, what are they supposed to do?\"",
          "\"Mr. Noble and Mr. Romney came home from Sturgis Monday with twenty rabbits apiece.\"",
          "\"Those men, they used to be best friends.\""
        ],
        answerIndex: 0
      },
      {
        prompt: "What does the author want readers to infer about Billie Jo's emotions when she writes \"I couldn't get the muscles in my throat relaxed enough to tell her how much I'd miss her\"?",
        choices: [
          "She is sad and holding back tears.",
          "She is angry and trying not to yell.",
          "She is sick with a sore throat.",
          "She is sad and crying loudly."
        ],
        answerIndex: 0
      },
      {
        prompt: "How does Billie Jo feel about her home?",
        choices: [
          "She feels very connected to it and never wants to leave.",
          "She does not care one way or another where she lives as long as she is with her family.",
          "She wants to follow her best friend Livie Killian to California.",
          "She wants to leave her home because she believes her family will find a better life somewhere other than Oklahoma."
        ],
        answerIndex: 0
      },
      {
        prompt: "Why is Billie Jo annoyed with/disappointed in her mother?",
        choices: [
          "All of these",
          "She doesn't think her mother makes a big enough deal out of her test scores.",
          "She doesn't let her play the piano as often as she'd like.",
          "She says Arley Wanderdale is not a real music teacher."
        ],
        answerIndex: 0
      },
      {
        prompt: "When Billie Jo characterizes her mother as \"an old mule on the subject of my schooling,\" what is she trying to say?",
        choices: [
          "Mrs. Kelby holds strong to her belief that school is important.",
          "Mrs. Kelby thinks Billie Jo should skip school to learn about farming.",
          "Mrs. Kelby thinks Billie Jo should learn more about animals.",
          "Mrs. Kelby holds strong to her belief that school is not important."
        ],
        answerIndex: 0
      },
      {
        prompt: "Why does Mr. Kelby consider getting a loan from the government?",
        choices: [
          "to purchase new wheat to plant where the winter crop died out",
          "to purchase more land to expand his farm",
          "to start a college fund for Billie Jo and the baby on the way",
          "to pay off debts to the people in town"
        ],
        answerIndex: 0
      },
      {
        prompt: "What kind of student is Billie Jo?",
        choices: [
          "She is a very capable student.",
          "She struggles in school.",
          "She misses a lot of class.",
          "She only does well in music class."
        ],
        answerIndex: 0
      },
      {
        prompt: "How does the Kelby family show their generosity?",
        choices: [
          "They share rabbit meat with other families who are hungry.",
          "They donate food and clothing to those less fortunate than themselves.",
          "They play music for the people in town's entertainment.",
          "They check on their neighbors during the dust storm."
        ],
        answerIndex: 0
      },
      {
        prompt: "Which example from the text shows a character attempting to find humor in the dust storms?",
        choices: [
          "Daddy says, \"The potatoes are peppered plenty tonight, Polly, and chocolate milk for dinner, aren't we in clover!\"",
          "Ma says, \"Bay, it hasn't rained enough to grow wheat in three years.\"",
          "\"Daddy won't have to pay a dime till the crops come in.\"",
          "Billie Jo describing how the \"wind blew plate-glass windows in, tore electric signs down, [and] ripped wheat straight out of the ground.\""
        ],
        answerIndex: 0
      },
      {
        prompt: "Billie Jo found a way of gaining what she wants \"by catching Ma off guard.\" Which word best describes Billie Jo's actions?",
        choices: [
          "manipulative",
          "honest",
          "unfocused",
          "distracted"
        ],
        answerIndex: 0
      },
      {
        prompt: "What example from the text most shows someone being ungrateful?",
        choices: [
          "Mr. Hardly only \"clearing his throat\" when Billie Jo brought his change back to the store",
          "Billie Jo \"thinking about how many sheets of new music fifty cents would buy\"",
          "Ma deciding to bake Daddy a cake because \"there wasn't enough for anything like a real present\"",
          "Billie Jo \"tucking the list into [her] pocket along with the change\""
        ],
        answerIndex: 0
      },
      {
        prompt: "What conflict arises for school-age children due to the setting of the novel?",
        choices: [
          "Children must find a way to concentrate on tests during the storms.",
          "The dust storms cause schools to close.",
          "State tests are postponed because of the storms.",
          "The children do not have a teacher because she can't travel due to the storms."
        ],
        answerIndex: 0
      },
      {
        prompt: "County Agent Dewey describes the wheat that remains after the dust storms have come through as \"little more than a wisp of what it should be.\" By using the word \"wisp,\" the author aims to...",
        choices: [
          "communicate just how little wheat is actually left",
          "imply that the farmers are to blame for not planting enough",
          "suggest that the wheat was softly blowing in the wind now",
          "explain that everyone expected more wheat to survive"
        ],
        answerIndex: 0
      },
      {
        prompt: "Billie Jo explains that she \"wince[s] at the sight of [Joe De La Flor's] rib-thin cattle.\" What does the author hope the reader will infer from her description?",
        choices: [
          "Billie Jo is very upset at seeing an animal suffering.",
          "Billie Jo herself is starving because there isn't enough food.",
          "Billie Jo does not understand why Joe De La Flor is refusing to feed his animals.",
          "Billie Jo is curious and can't stop looking at Joe De La Flor's cattle."
        ],
        answerIndex: 0
      },
      {
        prompt: "As used in the sentence \"Ma is bittering. I can see it in her mouth,\" the word \"bittering\" most likely means...",
        choices: [
          "becoming angry/upset",
          "getting happy/excited",
          "eating something unpleasant",
          "feeling nauseous from the pregnancy"
        ],
        answerIndex: 0
      },
      {
        prompt: "From Billie Jo's question, \"And how much more is out there most everyone else has heard of except me?\" readers should understand that...",
        choices: [
          "Billie Jo feels like she is missing out on a lot in life.",
          "Billie Jo wishes she could sing like Miss Freeland.",
          "Everyone from the Panhandle has traveled except for Billie Jo.",
          "Mad Dog is teasing Billie Jo about things she hasn't heard of."
        ],
        answerIndex: 0
      },
      {
        prompt: "How are Ma's apple trees symbolic?",
        choices: [
          "They are struggling to survive, just like the crops are.",
          "They are blossoming, just as Daddy's crops are.",
          "They are thirsty, just like the animals/livestock are.",
          "They are an eyesore, like the dusty landscape."
        ],
        answerIndex: 0
      },
      {
        prompt: "Without telling the reader directly, how does the author best remind readers they should always try to find the positive in a negative situation?",
        choices: [
          "In the poem \"World War,\" Daddy remembered the wild poppies and how they \"bloomed in the trail of the fighting, brightening the French countryside.\"",
          "In the poem \"Give Up on Wheat,\" Ma suggests, \"Try [planting] cotton, sorghum. If we plant the fields in different crops, maybe some will do better, better than wheat.\"",
          "In the poem \"Dust and Rain,\" Billie Jo notes how the rain \"came too hard, too fast, and washed the soil away, washed the wheat away with it.\"",
          "In the poem \"On the Road with Arley,\" Billie Jo explains that she's earning a little money playing [piano], thanks to Arley Wanderdale."
        ],
        answerIndex: 0
      },
      {
        prompt: "A dust storm has the power to negatively impact people...",
        choices: [
          "All of these",
          "emotionally",
          "physically",
          "financially"
        ],
        answerIndex: 0
      }
    ]
  },
  {
    id: "out-of-the-dust-2",
    title: "Out of the Dust — Comprehension Check 2 (Pages 55–149)",
    text: [
      "This practice set covers pages 55–149 of Out of the Dust by Karen Hesse. There is no passage to reread — answer each question using what you remember from the book. Page numbers and poem titles are given so you can look back if you have the book.",
      "Read every choice before you pick one. Many questions ask about the author's purpose or what you can infer, so think about why the author included a detail, not just what it says."
    ].join("\n\n"),
    questions: [
      {
        prompt: "The purpose of writing \"Ma is as ripe as a melon\" (pg. 55) is...",
        choices: [
          "to explain that she is about ready to have the baby",
          "to explain that she looks green from her nausea",
          "to explain that her body is very round",
          "to explain that she has cravings for melon"
        ],
        answerIndex: 0
      },
      {
        prompt: "Choose the correct definition or synonym for antiseptic (used on pg. 62).",
        choices: [
          "free from germs; prevents infection",
          "burned; blackened",
          "a state of near unconsciousness",
          "distorted; misshapen; disfigured"
        ],
        answerIndex: 0
      },
      {
        prompt: "In the poem \"Nightmare\" (pgs. 63–65), Billie Jo dreams of many terrible things. What was the author's purpose in including this poem?",
        choices: [
          "She wanted to convey just how much the accident will impact Billie Jo.",
          "She wanted to foreshadow all the horrible things to come.",
          "She wanted to show how dramatic Billie Jo's dreams can be.",
          "She wanted to tie in bits and pieces from all over the novel."
        ],
        answerIndex: 0
      },
      {
        prompt: "Daddy most likely spends the family emergency money in the poem \"Drinking\" (pg. 67) because...",
        choices: [
          "He is having trouble handling the emotions he is feeling.",
          "He didn't know it was the family's emergency money.",
          "He doesn't care that it is the family's emergency money.",
          "He knows he can always make more money."
        ],
        answerIndex: 0
      },
      {
        prompt: "What is the author's purpose for including the grasshopper invasion? (pgs. 68–69)",
        choices: [
          "to mirror Ma's death from the fire/giving birth with that of the trees' death from the grasshoppers",
          "to show readers that the dust is not the only environmental toll impacting people",
          "to show readers that despite Billie Jo's own injuries, she will stop at nothing to try to save the trees",
          "All of these"
        ],
        answerIndex: 0
      },
      {
        prompt: "How does Aunt Ellis' arrival change the plot line? (pgs. 70–72)",
        choices: [
          "She does not change the plot line.",
          "She takes Billie Jo's brother to raise as her own.",
          "She interrupts Ma's funeral.",
          "She insists that Billie Jo must come to live with her."
        ],
        answerIndex: 0
      },
      {
        prompt: "Who does Billie Jo name her little brother after? (pgs. 70–72)",
        choices: [
          "the President",
          "Mr. Kelby",
          "a neighbor",
          "their grandfather"
        ],
        answerIndex: 0
      },
      {
        prompt: "Choose the correct definition or synonym for octaves (used on pg. 73).",
        choices: [
          "series of eight notes on the musical scale",
          "bottom of a doorway",
          "distorted; misshapen; disfigured",
          "going down"
        ],
        answerIndex: 0
      },
      {
        prompt: "Why does Billie Jo refer to her father as a stranger? (\"The Empty Spaces,\" pg. 76)",
        choices: [
          "She and her father are both changing without Ma around.",
          "She feels she never really knew her father.",
          "She realizes she doesn't know him well.",
          "She and her father both decide it is best to go their separate ways."
        ],
        answerIndex: 0
      },
      {
        prompt: "What is the one thing Billie Jo can't seem to forgive her father for? (\"The Hole,\" pgs. 77–78)",
        choices: [
          "leaving the pail of kerosene by the stove",
          "taking Ma's money",
          "feeling sad about what happened",
          "not naming her baby brother"
        ],
        answerIndex: 0
      },
      {
        prompt: "Billie Jo's revelation that she \"can't hardly stay in the same room with\" (pg. 87) a piano causes readers to infer that...",
        choices: [
          "the piano reminds her of her mother",
          "her father does not allow her to go near the piano",
          "the family should sell the piano",
          "the piano no longer works"
        ],
        answerIndex: 0
      },
      {
        prompt: "When the author writes that the snow was \"clinging to the earth\" (pg. 90), she was using an example of...",
        choices: [
          "personification",
          "hyperbole",
          "metaphor",
          "simile"
        ],
        answerIndex: 0
      },
      {
        prompt: "What upsets Billie Jo the most about her father being unable to tell her Mad Dog's real name? (\"Mad Dog's Tale,\" pg. 93)",
        choices: [
          "She knows her mother would have been able to tell her.",
          "She really wants to know Mad Dog's real name.",
          "She realizes her father does not know many people.",
          "She thinks that Mad Dog was lying about how he got his nickname."
        ],
        answerIndex: 0
      },
      {
        prompt: "What do the poems \"State Tests Again\" (pg. 99) and \"Christmas Dinner Without the Cranberry Sauce\" (pgs. 100–101) have in common?",
        choices: [
          "They both focus on Billie Jo missing her Mother.",
          "They both focus on how lonely Billie Jo feels.",
          "They both focus on the things Mr. Kelby can't do.",
          "They both focus on celebrations at school."
        ],
        answerIndex: 0
      },
      {
        prompt: "Why did the author most likely go into detail about what Joe De La Flor's suffering cows look like? (\"Driving the Cows,\" pgs. 102–103)",
        choices: [
          "to show how the dust storm conditions are impacting animals",
          "to show what a bad caretaker Joe De La Flor is",
          "to show how unfair the government is for taking them",
          "to show that people are neglecting their animals to feed themselves"
        ],
        answerIndex: 0
      },
      {
        prompt: "In the poem \"First Rain\" (pgs. 104–106), which sentence best supports the idea that Billie Jo is grateful for the rain?",
        choices: [
          "\"I button into my dress, slip on my sweater, and push my way off the porch...\"",
          "\"cursing the grit against my skin...swearing I'll leave this forsaken place.\"",
          "\"I hear the first drops. Like the tapping of a stranger at the door of a dream...\"",
          "\"Restless, I tangle in the dusty sheets, sending the sand flying...\""
        ],
        answerIndex: 0
      },
      {
        prompt: "The main reason the author includes the poem \"Haydon P. Nye\" (pgs. 107–108) is to...",
        choices: [
          "trace the history of the land of the Oklahoma Panhandle",
          "pay tribute to a character who was very close to the Kelby family",
          "explain how the railroad originated in the Oklahoma Panhandle",
          "discuss how much influence Mr. Nye would have over the farmers"
        ],
        answerIndex: 0
      },
      {
        prompt: "In the poem \"Outlined by Dust,\" the best definition or synonym for festered (pg. 111) is...",
        choices: [
          "decayed; rotted; infected",
          "burned; blackened",
          "perfect; smooth; beautiful",
          "died from being unable to breathe"
        ],
        answerIndex: 0
      },
      {
        prompt: "The reader can infer that catching her father singing, as mentioned in the poem \"Outlined by Dust\" (pgs. 111–114), makes Billie Jo feel...",
        choices: [
          "hopeful",
          "angry",
          "indifferent",
          "annoyed"
        ],
        answerIndex: 0
      },
      {
        prompt: "Which piece of text best supports the idea that Sheriff Robertson feels bad for the children of the Panhandle? (\"Something Sweet from Moonshine,\" pgs. 125–127)",
        choices: [
          "\"These kids,\" Sheriff Robertson said, \"ought to have something sweet to wash down their dusty milk.\"",
          "\"He found jugs of finished whiskey, and barrels and barrels of mash, he found two sacks of rye, and he found sugar, one thousand pounds of sugar.\"",
          "\"The government men took Ashby and Rush off to Enid for breaking the law...\"",
          "All of these"
        ],
        answerIndex: 0
      },
      {
        prompt: "Billie Jo states, \"I figure if I practice enough I won't shame myself\" in reference to the piano in the poem \"Dreams\" (pgs. 127–128). By using the word shame, the author implies that Billie Jo feels ______ about her piano playing.",
        choices: [
          "embarrassed",
          "proud",
          "indifferent",
          "pleased"
        ],
        answerIndex: 0
      },
      {
        prompt: "What does the author mean when she has Billie Jo state, \"I have a hunger bigger than Joyce City. I want tongues to tie, and eyes to shine at me like they do at Mad Dog Craddock\"? (pg. 128)",
        choices: [
          "Billie Jo wants people to be impressed by her, and she wants to be as good a performer as Mad Dog Craddock.",
          "Billie Jo wants people to be impressed by her, and she knows she needs to win so her family will have food to eat.",
          "Billie Jo knows she needs to win so her family will have food to eat.",
          "Billie Jo wants to be as good a performer as Mad Dog Craddock, but she does not care what people think of her."
        ],
        answerIndex: 0
      },
      {
        prompt: "What is the purpose of the first stanza in the poem \"The Competition\" (pgs. 129–133)?\n\n\"I suppose everyone in Joyce City and beyond, all the way to Felt and Keyes and even Guymon, came to watch the talent show at the Palace, Thursday night.\"",
        choices: [
          "to clarify that there aren't many opportunities for entertainment in the Panhandle",
          "to explain that the theater was full",
          "to tell how far everyone had to travel",
          "to give readers the names of surrounding towns"
        ],
        answerIndex: 0
      },
      {
        prompt: "Choose the correct definition or synonym for parched (on pg. 135).",
        choices: [
          "thirsty",
          "hungry",
          "tired",
          "ready to party"
        ],
        answerIndex: 0
      },
      {
        prompt: "After the show at the Palace Theatre, Arley tries to convince Billie Jo to do a show with them at the school, but she refuses. Why? (\"The Piano Player,\" pgs. 134–135)",
        choices: [
          "She is still in too much pain.",
          "Her father tells her she can't.",
          "She decides she doesn't like playing the piano anymore.",
          "She doesn't have a way to get there for the show."
        ],
        answerIndex: 0
      },
      {
        prompt: "After Billie Jo gives in and plays the piano at the school show, she says \"But my hands are no good anymore, my playing's no good. Arley understands. I think. He won't ask again\" (pg. 136). The purpose of the author including this text is to show that Billie Jo...",
        choices: [
          "is feeling defeated",
          "has realistic expectations",
          "will always be good friends with Arley",
          "is not a good piano player"
        ],
        answerIndex: 0
      },
      {
        prompt: "Drawing on context clues, what is most likely the reason Billie Jo does not like the idea of her father attending night school? (\"Night School,\" pgs. 138–139)",
        choices: [
          "She is afraid he will meet a woman to replace her mother.",
          "She likes to spend time with him in the evenings.",
          "She thinks it is a waste of money.",
          "It leaves more work for her to do around the house."
        ],
        answerIndex: 0
      },
      {
        prompt: "The fact that Pete Guymon was so quickly replaced after he died of dust pneumonia suggests... (\"Dust Pneumonia,\" pgs. 140–141)",
        choices: [
          "people depended on the produce and other goods he delivered",
          "no one was upset about his death",
          "the circumstances surrounding his death were suspicious",
          "Mr. Hardly knew someone who needed a job right away"
        ],
        answerIndex: 0
      },
      {
        prompt: "Which of the following lines from \"Dust Storm\" (pgs. 142–146) does NOT support the idea that Billie Jo cares about her father?",
        choices: [
          "None of them — all three of these lines support that Billie Jo cares about her father.",
          "\"...my father would come out to find me if I didn't show, and get himself lost in the raging dust and maybe die and I didn't want that burden on my soul.\"",
          "\"I waited for my father through the night, coughing up dust, cleaning dust out of my ears, rinsing my mouth, blowing mud out of my nose.\"",
          "\"It hurt, the sight of him brown with dirt, his eyes as red as raw meat, his feet bruised from walking in worn shoes...\""
        ],
        answerIndex: 0
      },
      {
        prompt: "In the poem \"Motherless\" (pg. 148), the terms \"brittle and sharp\" are used to describe Ma and life on the Panhandle. What two words below best replace \"brittle and sharp\" for clarity when describing both the Panhandle and Ma?\n\n(Don't just pick the synonyms — these could all be synonyms. Think back to the poem and choose the set of words that best describes Ma and life on the Panhandle.)",
        choices: [
          "rigid and harsh",
          "breakable and pointy",
          "yielding and loud",
          "weak and severe"
        ],
        answerIndex: 0
      }
    ]
  }
];
