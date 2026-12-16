export type Track = 'reading' | 'listening' | 'writing' | 'speaking';
export type Kind = 'choice' | 'gap' | 'order' | 'essay' | 'speech';
export type AudioCue = { id: string; script: string; dialogue?: string[] };
export type Item = {
  id: string; track: Track; task: string; kind: Kind; title: string; question: string;
  group: string; passage?: string; audio?: AudioCue; choices?: string[]; answer?: string;
  evidence?: string; criterion: string; seconds?: number;
};
export const SECTIONS: Record<Track,{short:string; label:string; minutes:number; count:number}> = {
  reading: {short:'RC',label:'Reading',minutes:30,count:50},
  listening:{short:'LC',label:'Listening',minutes:29,count:47},
  writing:{short:'WR',label:'Writing',minutes:23,count:12},
  speaking:{short:'SP',label:'Speaking',minutes:8,count:11},
};
export const ORDER = Object.keys(SECTIONS) as Track[];
export const TASK = {
  gap:'Complete the Words', daily:'Read in Daily Life', read:'Read an Academic Passage',
  reply:'Listen and Choose a Response', conversation:'Listen to a Conversation',
  notice:'Listen to an Announcement', talk:'Listen to an Academic Talk',
  build:'Build a Sentence', email:'Write an Email', discussion:'Write for an Academic Discussion',
  repeat:'Listen and Repeat', interview:'Take an Interview',
};
type Q = [criterion:string, question:string, correct:string, ...distractors:string[]];
const mcq = (track:Track,task:string,group:string,title:string,content:string|AudioCue,qs:Q[]):Item[] =>
  qs.map(([criterion,question,answer,...wrong],i) => {
    const shift = [...group].reduce((s,c)=>s+c.charCodeAt(0),i)%4;
    const options=[answer,...wrong];
    return {id:group+'-'+(i+1),track,task,group,title,kind:'choice',question,answer,criterion,
      choices:[...options.slice(shift),...options.slice(0,shift)],
      ...(typeof content==='string'?{passage:content}:{audio:content}), evidence:answer};
  });
const gaps=(group:string,title:string,p:string):Item[] => {
  const words=[...p.matchAll(/\[([a-z]+)\|([a-z]+)\]/g)];
  return words.map((w,i)=>({id:group+'-'+(i+1),track:'reading',task:TASK.gap,group,title,kind:'gap',
    criterion:'어형·철자',passage:p.replace(/\[([a-z]+)\|([a-z]+)\]/g,(_,a,b,offset)=>{const k=p.slice(0,offset).split('[').length;return '['+k+': '+a+'＿'.repeat(b.length)+']'}),
    question:'Complete gap '+(i+1)+': '+w[1]+'＿'.repeat(w[2].length), answer:w[2],evidence:w[1]+w[2],
  }));
};
const daily=(id:string,title:string,passage:string,qs:Q[])=>mcq('reading',TASK.daily,'daily-'+id,title,passage,qs);
const academic=(id:string,title:string,passage:string,qs:Q[])=>mcq('reading',TASK.read,'rc-'+id,title,passage,qs);
const r:Item[]=[
...gaps('gap-lights','Lighting a market square','The night market reduced its energy [con|sumption] without closing earlier. It [rep|laced] lamps above unused tables and moved the most [pop|ular] stalls closer together. Sensors [mea|sured] the number of visitors every hour, while vendors kept a written [rec|ord] of sales. The changes were [gra|dual] because managers wanted to check whether darker paths felt [un|safe]. A later [sur|vey] found that shoppers generally preferred the [bri|ghter] central walkway. The city will now [com|pare] results across seasons.'),
...gaps('gap-stream','Reading a stream','After a storm, a stream can carry soil [par|ticles] from nearby fields. A student team [col|lected] water samples at three bridges and [lab|eled] every bottle with a location and time. They [fil|tered] some samples immediately, but stored others for a [sep|arate] chemical analysis. The first bridge had the [high|est] amount of suspended material. This [obser|vation] did not prove that the closest field was the [sou|rce], because smaller channels fed the stream upstream. The team [repea|ted] the study to test whether the pattern was [con|sistent].'),
...gaps('gap-library','Libraries that lend tools','Some libraries lend tools as well as books. A new program uses public [fund|ing] to buy items that many households cannot [aff|ord]. Before people [bor|row] a drill, they take a short safety lesson. Staff [rec|ord] each item’s condition before it leaves the building. This system [pre|vents] small problems from becoming dangerous. Some tools are [pop|ular] near the start of spring, so users can [res|erve] them online. If nobody needs an item for several months, staff may [rep|lace] it with something more useful. The goal is to [red|uce] waste while preserving [acc|ess] to equipment.'),
...daily('kayak','Equipment checkout','The outdoor club lends kayaks on Saturdays from 8 a.m. until noon. Reserve by Thursday and collect equipment by 10 a.m. Unclaimed reservations are released at 10:15. Bring your student ID and a reusable water bottle. If winds exceed the safety limit, the supervisor sends a cancellation text. Canceled reservations do not carry over.',[
 ['목적','Why was this notice written?','To explain how to borrow kayaks','To recruit a safety supervisor','To advertise a wind study','To move the club meeting'],
 ['세부','When must a borrower collect equipment?','By 10 a.m.','By exactly 10:15 a.m.','By noon','On Thursday'],
 ['추론','What should a student do after a weather cancellation?','Make a new reservation','Return rented equipment immediately','Wait for an automatic transfer','Pay a late fee']]),
...daily('portfolio','Portfolio workshop','On Tuesday, the Career Studio will hold a portfolio workshop in Cedar 112 from 4 to 5 p.m. Bring one work sample you can discuss. Staff will give brief comments, not edit files. The first 12 registrations receive a seat. Students on the waitlist may attend if they receive a confirmation by noon.',[
 ['목적','What is the main purpose?','To announce a workshop and its requirements','To request completed portfolios from staff','To sell editing software','To post hiring results'],
 ['세부','What must a participant bring?','One work sample','A printed resume and transcript','An invitation from a teacher','A laptop from Cedar 112'],
 ['추론','What should waitlisted students do before going?','Check for a confirmation','Submit a second work sample','Arrive at noon without asking','Edit files for the other attendees']]),
...daily('tools','Community repair desk','Bring one small electrical appliance to the Sunday repair desk. Volunteers explain likely faults but cannot guarantee a repair. Items with damaged batteries cannot be accepted. Replacement parts are sold separately, and scheduling is handled at the desk rather than through the center website.',[
 ['목적','What service is described?','Help diagnosing a small appliance','A guaranteed appliance exchange','A battery recycling pickup','An online electronics class'],
 ['세부','Which item cannot be accepted?','A device with a damaged battery','A small fan','A desk lamp','A small electrical appliance'],
 ['추론','How should someone arrange a time?','Ask at the desk','Use the center website','Contact a parts manufacturer','Send the appliance by mail']]),
...daily('locker','Locker rental message','Your athletic locker rental ends on March 20. To extend it, pay at the main office before 6 p.m. that day. Anything left behind will move to lost and found and can be reclaimed for two weeks. The office cannot extend lockers over the phone.',[
 ['목적','What is this message mainly about?','An expiring locker rental','New sports teams','Changes to office hours','A closed lost-and-found office'],
 ['세부','How long can items be reclaimed?','Two weeks','Until 6 p.m.','One month','One day'],
 ['추론','What should a student do to keep the locker?','Pay in person at the main office','Call the main office for an extension','Place belongings in lost and found','Wait until March 21']]),
...daily('museum','Museum group visit','School groups enter the Hill Museum through the garden gate. The main lobby does not handle group check-in. A teacher should bring the group count and booking email. A bag shelf is available, but the gallery has no water fountain; bottled water is allowed only outside the gallery.',[
 ['목적','Who is the notice intended for?','School groups visiting the museum','Museum gallery artists','Garden maintenance staff','Individual members renewing passes'],
 ['세부','What should the teacher bring?','The group count and booking email','An original photo ID for every visitor','A receipt from the main lobby','A museum map'],
 ['추론','Where can a visitor drink bottled water?','Outside the gallery','At a fountain inside the gallery','Only in the main lobby at check-in','At the bag shelf inside the gallery']]),
...academic('coral','Corals and changing light','Reef-building corals host microscopic algae that supply sugars produced by photosynthesis. Algae density can fall when water gets unusually warm; this makes coral tissue look pale. Some laboratory studies find slower recovery under bright light. One explanation is that stressed cells have fewer ways to handle the additional energy from light. Researchers caution that other conditions also matter. Their trials used a single coral species and ran for only eight days. A follow-up survey will compare shaded and exposed colonies in different seasons.',[
 ['요지','What is the passage mainly about?','Why light may affect stressed corals','How coral colonies reproduce','Why algae cannot use sunlight','How to count reef fish'],
 ['세부','What do the algae supply to corals?','Sugars','Salt','Oxygen tanks','Sediment'],
 ['추론','Why might extra light slow recovery?','Stressed cells may struggle to handle its energy','Bright light cools the water too quickly','The tanks stop measuring water','Algae can only survive without light'],
 ['어휘','What does “pale” most nearly mean?','Light in color','Large in size','Hard to measure','Rough in texture'],
 ['글의 기능','Why mention eight days?','To identify a limitation of the trials','To recommend a recovery deadline','To show that all corals recovered','To explain how long a season lasts']]),
...academic('notation','Shared map symbols','Before standardized road signs, travelers depended on local terminology and directions. A symbol with a simple shape can be recognized from farther away than a long phrase. Yet uniformity is not enough: people learn to read signs by encountering them repeatedly. In a study, participants read familiar symbols quickly, but an unfamiliar pictogram took longer than a short written label. The researchers advised introducing new symbols with a written caption until users had learned the visual code. They did not recommend removing all words from signs.',[
 ['요지','What is the main point?','Familiarity affects the usefulness of symbols','Drivers should stop reading road signs','Most local directions are inaccurate','Every sign needs a long caption'],
 ['세부','Which type was slower than a short written label?','An unfamiliar pictogram','A familiar simple symbol','A long local direction read out loud','A standardized road name'],
 ['추론','Why are written captions useful during a transition?','They help people learn a new symbol','They make all signs recognizable from farther away','They prevent any need for repetition','They replace visual symbols permanently'],
 ['어휘','What is “uniformity” closest to?','Consistency','Distance','Movement','Difference'],
 ['글의 기능','Why does the author mention the researchers’ last recommendation?','To avoid overstating what the study supports','To reject road signs completely','To introduce another laboratory study','To explain road-building costs']]),
...academic('shade','Shade and city measurement','Urban tree canopies can cool pedestrians even when air temperature falls only slightly. Shade reduces radiant energy reaching the human body, and leaves can cool the air as water evaporates from them. To distinguish these effects, a research team used paired outdoor sensors. One sensor measured air temperature inside a protective shield; another measured a surface that absorbed radiation. The largest differences appeared in the radiation measurements around midday. No measurements were made after sunset, so the findings tell us little about cooling at night.',[
 ['요지','What distinction organizes the passage?','Air temperature versus heat from radiation','Nighttime cooling versus wind forecasts','Tree species versus leaf colors','Building height versus roadway width'],
 ['세부','What did the shielded sensor measure?','Air temperature','The number of pedestrians','Radiant energy on a surface','Evaporation from a single tree'],
 ['추론','What can the team say about the nighttime effect?','There is not enough evidence to estimate it','The two effects must be equal','It is stronger than the midday effect','The trees always warm the city'],
 ['어휘','What is “paired” closest to?','Used in matched sets','Stored after testing','Heated during the day','Replaced with new ones'],
 ['글의 기능','Why are midday measurements mentioned?','To say when the key difference was clearest','To justify measuring only at night','To describe how sensors are built','To explain how many leaves a tree has']]),
];
const cue=(id:string,script:string,dialogue?:string[]):AudioCue=>({id,script,dialogue});
const listen=(kind:string,id:string,title:string,script:string,qs:Q[],dialogue?:string[])=>mcq('listening',kind,'lc-'+id,title,cue('lc-'+id,script,dialogue),qs);
const responses: [string,string,string,string,string][] = [
 ['Could you hold the elevator for a moment?','Of course. Come on in.','It was on the top shelf.','Not yet; I have not read it.','Every elevator has a mirror.'],
 ['Do you know where I can print a poster?','Try the copy center next to the library.','The poster was very colorful.','It is too late to call him.','I bought it last winter.'],
 ['Would you mind turning the music down?','Not at all. I will lower it.','It was on sale yesterday.','I prefer the green notebook.','Sorry, I cannot go on Friday.'],
 ['I thought the lab opened at nine.','It does on weekdays, but today is Saturday.','Nine is my favorite number.','That is a nice lab coat.','The result was unexpected.'],
 ['Can I borrow a pen for this form?','Sure, you can use this one.','The deadline was last week.','You are filling an entire page.','I finished the course.'],
 ['Who should I contact about a broken projector?','Send a message to the classroom support team.','It is better to project in a dark room.','Yes, you can present first.','I moved the class online last month.'],
 ['Thanks for sending the notes so quickly.','You’re welcome. I hope they help.','The printer is at the back.','I cannot find the classroom.','Did the report come out next year?'],
 ['Do you want me to reserve two seats?','Yes, please. Mina is coming with me.','The seats were comfortable yesterday.','Two is less than ten.','I reserved a room last summer.'],
 ['Is there a quieter place to take this call?','There is an empty study booth down the hall.','The call starts at the same time.','The phone uses a new case.','I will make coffee downstairs.'],
 ['I cannot make it to the planning meeting.','No problem. I can send you the decisions afterward.','We have a new clock in the meeting room.','Yes, meetings often need planning.','The wall was painted on Friday.'],
 ['How long does the campus shuttle take?','About fifteen minutes in normal traffic.','It goes past the science building.','There are eight seats in this row.','The shuttle stop is painted blue.'],
 ['Sorry, is this cable yours?','No, but it might belong to the person at the next table.','It is longer than the charging table.','I bought my laptop online.','Cables do not usually have batteries.'],
 ['Would it be all right if I turned this in tomorrow?','Yes, as long as you upload it by noon.','I printed two copies before class.','The office moved last year.','I am returning the library copy.'],
 ['Are you still looking for someone to run the survey?','Yes, do you know anyone who is interested?','The survey had twelve questions.','I went running before class.','The file is in a different font.'],
 ['Would you like me to email you the revised schedule?','Yes, please send it before lunch.','Last year the class was much smaller.','My desk is next to the window.','No, I did not buy the blue one.'],
 ['Can you tell me if the help desk is still open?','It closes at five, so you still have time.','The desk is made of wood.','I took the earlier train.','We can meet next month instead.'],
];
const conversations: Array<[string,string,string[],Q[]]>=[
 ['locker','Collecting equipment',[
  'Hello, I reserved a recorder for an interview on Friday, but the confirmation says I have to collect it today.',
  'Those lockers reset every night. If you need a Friday pickup, I can change the booking, but only the smaller recorder is available then.',
  'The smaller one is fine. Will I have to bring another power cable?',
  'No, the case includes a charger. Just return everything before the desk closes at five on Monday.'],
  [['목적','Why did the student visit the desk?','To change a recorder pickup','To reserve a study seat','To report a missing charger','To cancel an interview'],
   ['세부','What equipment is available Friday?','A smaller recorder','A video camera','A larger recorder','A spare locker'],
   ['행동','What should the student do on Monday?','Return the recorder and charger before five','Bring a faster charger','Contact the interview partner','Reserve Friday equipment again']]],
 ['lab','Choosing a lab session',[
  'Professor, the Thursday field session conflicts with my train. Could I move to the Monday group?',
  'Monday has room, but they meet at an outdoor pond, not at the greenhouse.',
  'Should I bring boots? Last time the path was quite muddy.',
  'Yes, and meet outside the campus gate at two. I will bring extra sample bottles.'],
  [['목적','Why does the student want a different session?','A travel conflict','The Monday group has too many students','Mud damaged the greenhouse','The samples were missing'],
   ['세부','Where does the Monday group do the work?','At a pond','In the greenhouse','At a train station','In a chemistry classroom'],
   ['행동','What is the student expected to bring?','Boots','Extra sample bottles','A greenhouse key','A printed train schedule']]],
 ['audit','Fixing a survey chart',[
  'I cannot explain why our survey chart has 104 responses when we collected only 100 questionnaires.',
  'Did you keep the four records from your practice session? They were stored in the same folder.',
  'I think I did. Should I delete them from the original file?',
  'Keep the original. Mark them as practice in a copy, then rebuild the chart from the filtered copy.'],
  [['문제','What problem is being discussed?','The chart shows too many responses','The questionnaires were written in the wrong language','The survey has no folders','Four people refused to answer'],
   ['추론','What likely explains the mismatch?','Practice responses were included','The chart omitted several rows','Participants received different surveys','One hundred files were deleted'],
   ['행동','What does the second speaker recommend?','Filter a copy while keeping the original','Change 104 to 100 by hand','Discard the whole survey','Move all records to another computer']]],
 ['bake','Planning a festival stall',[
  'I estimated fifty muffins, but there are actually two performances on the festival morning.',
  'Last year we sold more fruit than muffins at the later event. Can we offer apples instead of a second batch?',
  'That would save us from renting another oven. I can take care of buying the apples.',
  'Great. Send me the receipt, and I will add it to the budget sheet.'],
  [['문제','What changed the original estimate?','There are two performances','The oven stopped working','The price of apples tripled','A receipt went missing'],
   ['세부','What sold well at the later event last year?','Fruit','Bread','Coffee','Muffins'],
   ['행동','What will the first speaker do?','Buy apples','Rent a second oven','Cancel a performance','Make the final budget sheet']]],
];
const l:Item[]=[
 ...responses.flatMap(([script,answer,...wrong],i)=>listen(TASK.reply,'response-'+(i+1),'Choose a response',script,[['응답 적절성','Choose the most appropriate response.',answer,...wrong]])),
 ...conversations.flatMap(([id,title,turns,qs])=>listen(TASK.conversation,id,title,turns.join(' '),qs,turns)),
 ...listen(TASK.notice,'storm','Campus routes','Due to high winds, the campus service gate will close at two this afternoon. Use the north entrance, even to reach the gym. The bike parking area stays open, but riders must walk their bikes through the gate. Crews will inspect the gate tomorrow morning, and the transport office will post the reopening time online.',[
  ['요지','What does the announcement explain?','A temporary entrance change','A change in gym fees','A permanent parking ban','A notice about bike sales'],
  ['세부','What should cyclists do at the gate?','Walk their bikes through it','Leave their bikes at the gym','Enter through the service gate','Return only tomorrow afternoon'],
  ['행동','Where can people check the reopening time?','On the transport office website','On the gym entrance ticket','In the bicycle repair shop','At the city train station']]),
 ...listen(TASK.notice,'samples','Laboratory handoff','Attention all field volunteers. Beginning next week, you should leave sample bottles in the blue refrigerator in Room 14. The old cabinet was never intended for overnight storage. Write the collection date on the label before refrigerating a bottle. If a sample arrives after five, send the field coordinator a brief message so it can be logged the next morning.',[
  ['요지','What is the announcement about?','A new procedure for storing samples','A new hour for a lecture','A replacement field coordinator','Selling unused refrigerators'],
  ['세부','What goes on each label?','The collection date','The volunteer’s phone number','The room temperature','The name of a nearby river'],
  ['행동','What happens after five?','Volunteers must notify the coordinator','Room 14 is closed permanently','Samples go in the old cabinet','The sample must be opened immediately']]),
 ...listen(TASK.notice,'market','Library sale','This message is for anyone helping with the library sale. The morning team meets at the loading door at half past eight. Bring gloves for moving boxes. The afternoon team should arrive at noon and collect an apron from the help desk. Food will be served outside because drinks and snacks are not permitted near the book tables.',[
  ['요지','Who should pay attention to the announcement?','Volunteers at the library sale','People applying for a library card','Students searching a catalog','Cooks working in the cafeteria'],
  ['세부','What does the morning team need to bring?','Gloves','Aprons','Books to sell','Outdoor tables'],
  ['추론','Why is food served outside?','Food is not permitted near the books','The library has no workers inside','The loading door opens inward','The help desk only sells hot food']]),
 ...listen(TASK.talk,'seeds','Seed banks and local adaptation','A seed bank preserves genetic material, not a perfect copy of an ecosystem. For example, the same species may grow at both a wet lowland site and a dry hillside. Plants from the hillside often germinate at different times. Collecting only from the lowland might therefore leave the archive with seeds that perform poorly on dry land. To reduce this risk, field teams sample multiple locations and record the site conditions. The labels matter as much as the number of seeds, because future researchers need to know where the material came from.',[
  ['요지','What is the main topic?','Why seed banks sample different locations','How to build a dry hillside','Why plants stop producing seeds','How older ecosystems disappear'],
  ['세부','What can vary between the two plant populations?','When seeds germinate','How labels are printed','Which archive is oldest','The number of field teams'],
  ['글의 기능','Why mention the lowland and hillside?','To illustrate why sampling one location can miss useful variation','To argue that seeds cannot be stored','To describe the locations of two refrigerators','To show which land should be sold'],
  ['추론','Why is location information useful later?','It helps match material to likely conditions','It replaces all experiments on the seeds','It prevents the need to count seeds','It makes all seeds germinate at once']]),
 ...listen(TASK.talk,'echo','How galleries control echoes','An echo does not always mean a room is large. It also depends on how its surfaces reflect sound. Glass and polished floors return a large share of the sound that reaches them. A fabric panel absorbs more. A museum recently added panels behind benches instead of covering an entire hall. Visitors near the benches reported clearer speech, but people by the entrance still heard reflections. The project illustrates why the position of acoustic treatment matters, not just the total amount of material.',[
  ['요지','What is the main point?','The location of sound treatment matters','Moving a museum is inexpensive','Fabric always makes speech louder','Glass is the best material for a bench'],
  ['세부','Which surface absorbs more sound?','A fabric panel','A polished floor','A pane of glass','A bare stone wall'],
  ['세부','Where was speech clearer after the change?','Near the benches','At the entrance','In the street outside','Only behind the ticket counter'],
  ['추론','If the museum wants to help visitors at the entrance, what should it test?','Treating nearby reflective surfaces','Increasing the bench height','Opening the entrance all night','Adding more floor polish']]),
 ...listen(TASK.talk,'clock','Comparing clock records','When historians compare weather diaries, the numbers are only part of the evidence. Some diarists wrote at sunrise, while others wrote after breakfast. A temperature difference between two villages could simply reflect a different time of observation. In one project, researchers paired diary entries with railway records that listed local times. That extra information helped them compare observations made at similar hours. When the time was unclear, the researchers left the measurement out of their main calculation rather than assigning it a guessed time.',[
  ['요지','What challenge is the lecturer describing?','Comparing measurements made at different times','Reading the names of railway stations','Estimating how many diaries were printed','Saving diaries from water damage'],
  ['세부','What provided additional time information?','Railway records','Weather balloons','New wristwatches','Modern village maps'],
  ['글의 기능','Why mention sunrise and breakfast?','To give examples of differing observation times','To explain why writers disliked breakfast','To compare morning recipes','To describe train delays'],
  ['행동','How did the researchers handle unknown times?','They excluded those entries from the main calculation','They assigned every entry to noon','They replaced them with construction records','They merged the two villages into one site']]),
];
const order=(id:string,question:string,answer:string):Item=>({id,track:'writing',task:TASK.build,kind:'order',group:'wr-build',title:'Build a Sentence',question,answer,criterion:'문장 구조'});
const w:Item[]=[
 order('wr-order-1','What do you want to know about the library?','I want to know when the library closes.'),
 order('wr-order-2','Why did you contact the professor?','I contacted her because I missed the lecture.'),
 order('wr-order-3','Ask politely about changing your seat.','Could you tell me whether I can change seats?'),
 order('wr-order-4','Describe an action completed before the meeting.','The group had finished the report before we met.'),
 order('wr-order-5','Explain what you would do if a package arrived.','If a package arrived, I would call you.'),
 order('wr-order-6','Specify which students can check out a camera.','Students who finish the training can borrow a camera.'),
 order('wr-order-7','Connect the inconvenience and the outcome.','Although the train was late, we reached the station in time.'),
 order('wr-order-8','Ask for a copy of the announcement.','Would you mind sending me a copy of the announcement?'),
 order('wr-order-9','Say that the plan changed after a survey.','The plan was revised after the team reviewed the survey.'),
 order('wr-order-10','Say what you have been doing since January.','I have been working in the library since January.'),
 {id:'wr-email-main',track:'writing',task:TASK.email,kind:'essay',group:'wr-email',title:'Write an Email',criterion:'목적·요청·어조',seconds:420,
  question:'You booked a studio for a team recording, but the time on the confirmation differs from the time you chose. Write to the studio coordinator. Explain the mismatch, describe why the original time matters, and request a specific solution.'},
 {id:'wr-disc-main',track:'writing',task:TASK.discussion,kind:'essay',group:'wr-disc',title:'Academic Discussion',criterion:'입장·근거·전개',seconds:600,
  passage:'Professor: Should university courses allow students to choose between a group project and an individual project?\n\nLena: A choice lets students play to their strengths.\n\nOmar: Working with others is an important skill that everyone should practice.',
  question:'Add your own view to the discussion. Give a specific reason or example and engage with at least one idea above.'},
];
const sp=(id:string,task:string,script:string,i:number):Item=>({id,track:'speaking',task,title:task,kind:'speech',group:task,question:script,
 criterion:task===TASK.repeat?'누락·대치·순서':'과제 충족·전개',audio:cue(id,script),seconds:task===TASK.repeat?15:45});
const s:Item[]=[
 ...['Please leave your visitor badge on the desk.',
 'The bike repair station is just behind the science building.',
 'Check the booking date before you enter the identification number.',
 'Students who borrowed a camera should return it before Friday.',
 'Please place any unused materials on the shelf beside the elevator.',
 'The workshop was moved because a leak damaged the original classroom.',
 'Before submitting the request, verify that every member has approved the revised schedule.'].map((x,i)=>sp('sp-repeat-'+(i+1),TASK.repeat,x,i)),
 ...['Think of the last group assignment you completed. How did your team decide what to do first?',
 'Tell me about a time your team changed its approach halfway through a project. What did you learn?',
 'Some teams use an app to track project tasks, while others use a short meeting. Which works better for you, and why?',
 'Should universities give every team project the same planning guidelines, or should each team make its own? Explain your view.'].map((x,i)=>sp('sp-interview-a2-'+(i+1),TASK.interview,x,i)),
];
// Deterministic fixed form within the published 2026 task-allocation ranges.
const practiceOnly=(i:Item)=>i.id.startsWith('daily-kayak-')||['daily-locker-2','daily-museum-2'].includes(i.id)||
  i.id.startsWith('rc-notation-')||['lc-locker-2','lc-lab-2'].includes(i.id);
export const FULL:Item[]=[...r,...l,...w,...s].filter(i=>!practiceOnly(i));
// Each authored scenario stays on one side of the practice / transfer boundary.
const scenarios = [
  ["studio", "Your student film was assigned a screening room without captions. Write to the festival team. Describe the access issue, request suitable equipment and offer to test it.", "Should all student videos include captions?", "Captions help viewers follow unfamiliar accents.", "Editing captions takes time away from filming.", "Describe a time when a video taught you something that a textbook could not.", "What would you change about online lectures to help students concentrate?"],
  ["garden", "The irrigation system in your campus garden stopped working before a holiday. Email the grounds manager. Explain the risk to seedlings, request a repair and suggest a backup plan.", "Should universities turn some lawns into food gardens?", "Working outdoors helps students make friends.", "A garden needs care even during long breaks.", "Would you rather volunteer outdoors or organize a donation drive?", "How could a student group keep volunteers involved during vacations?"],
  ["bus", "An evening shuttle left before its posted departure time twice this week. Email campus transport. Identify the route and dates, explain the consequences and request a change.", "Should a city make buses free for students?", "Cheaper travel makes internships more accessible.", "Increasing the number of routes would help more people.", "How does your commute affect the way you plan your day?", "Would you accept a longer commute for a more rewarding job?"],
  ["archive", "A historical photo in a digital collection has the wrong date. Email the archivist. Identify the photo, describe your evidence and ask how to submit a correction.", "Should museums offer their entire collections online?", "Remote access makes local history available worldwide.", "A digital copy cannot convey the size or texture of an object.", "Tell me about an object that reminds you of an important event.", "Would you prefer a guided tour or exploring a museum by yourself?"],
  ["housing", "Construction outside your residence has moved to early mornings. Email the housing office. Describe the disruption, explain its effect on your schedule and suggest an alternative.", "Should first-year students be required to live on campus?", "Shared housing makes the transition to university easier.", "Rent can exceed what local students can afford.", "What makes a shared living space comfortable for you?", "How would you resolve a disagreement about noise with a roommate?"],
  ["exchange", "Your exchange application shows a missing document that you already uploaded. Write to the exchange office. Identify the document, describe when you sent it and request confirmation before the deadline.", "Should a semester abroad be part of every language degree?", "Daily conversations teach skills a classroom cannot.", "Students with family responsibilities need local options.", "Would you prefer a short study trip or a full year abroad?", "What habit would help you adjust to an unfamiliar city?"],
  ["repair", "The campus repair café returned your laptop without its charger. Write to the coordinator. Describe the charger, explain when you need it and arrange a pickup.", "Should manufacturers be required to sell spare parts directly to customers?", "Easy repairs reduce electronic waste.", "Keeping parts for older products raises costs.", "Tell me about something you learned to fix or make yourself.", "When would you pay for professional help instead of learning a skill online?"],
  ["food", "Your meal plan was charged twice for a group lunch. Write to dining services. Describe the transaction, explain what proof you have and ask for a refund.", "Should cafeterias offer a smaller menu to reduce food waste?", "Fewer dishes make demand easier to predict.", "Students with dietary restrictions already have limited choices.", "How do you decide what to eat during a busy week?", "Would you rather learn cooking from a family member or take a class?"],
  ["mentors", "Your assigned mentor works in a different field from the one you requested. Email the program director. Explain your goals, acknowledge the current mentor’s support and suggest a solution.", "Should employers assign a mentor to every new employee?", "A mentor can explain unwritten workplace rules.", "People may learn more from choosing their own advisers.", "Describe a piece of advice that changed how you study.", "What would you do if two people you trust gave you conflicting advice?"],
  ["library", "Your team booked a quiet room but needs to record a podcast. Write to the librarian. Identify the reservation, explain the equipment you need and propose two alternative times.", "Should libraries dedicate more space to group work?", "Students often lack a place to collaborate.", "Quiet rooms are difficult to find elsewhere.", "Where do you go when you need to focus on a difficult task?", "How would you design a space for a team with different working styles?"],
  ["sport", "The beginner swim class was moved to a pool across town. Email the sports office. Describe the travel problem, ask about another class and explain your availability.", "Should universities give academic credit for physical activity?", "Credit encourages students to build healthy routines.", "Grading exercise may discourage beginners.", "Do you prefer exercising on a schedule or whenever you have time?", "How would you help a friend get started with an unfamiliar activity?"],
  ["career", "Your internship interview overlaps with a required presentation. Write to the recruiter. Explain the conflict, express continued interest and propose another appointment.", "Should companies remove university names from job applications?", "Anonymous applications can reduce prestige bias.", "Course context helps recruiters interpret a transcript.", "Which skill would you most like to learn in your first job?", "How would you demonstrate a skill without formal work experience?"],
  ["press", "A campus newspaper article misquotes your club. Email the editor. Identify the sentence, clarify your actual position and request an update.", "Should news sites allow readers to comment anonymously?", "Anonymity can protect people with unpopular views.", "Named comments make harassment easier to address.", "What makes you trust a news story someone shares with you?", "How would you respond if a friend posted misleading information?"],
  ["design", "A poster you ordered arrived with a cropped logo. Email the print shop. Describe the error, explain the event deadline and propose a remedy.", "Should public art be selected by residents or by experts?", "Residents know what reflects their neighborhood.", "Experts can judge how well a design will age.", "Describe a public place whose design you particularly like.", "What would you change in your neighborhood on a small budget?"],
  ["lab", "Your project partner accidentally overwrote a shared data file. Email the lab assistant. Identify the file, explain what you have tried and ask for help restoring it.", "Should students be allowed to revise graded projects?", "Revision rewards learning from feedback.", "Extra attempts may give an advantage to students with more free time.", "Tell me about a mistake that changed the way you work.", "Should group members share responsibility when one person makes an error?"],
  ["music", "Your ensemble needs an extra rehearsal before a charity concert. Write to the music director. Explain why, request a room and offer a time that avoids other groups.", "Should cities subsidize free concerts in public parks?", "Free events bring people from different backgrounds together.", "Nearby residents bear the cost of noise and traffic.", "Do you enjoy live performances more than recordings?", "How would you persuade someone to try an unfamiliar style of music?"],
  ["conference", "The deadline for a conference abstract has moved forward. Write to the organizer. Explain your situation, ask for an extension and propose a submission date.", "Should professional conferences replace most travel with virtual meetings?", "Remote events allow more early career researchers to attend.", "Informal meetings often lead to new partnerships.", "Describe a time you had to present an idea to a new audience.", "What helps you feel comfortable asking a question in a large group?"],
  ["language", "Your conversation partner can no longer attend weekly sessions. Write to the language center. Describe your goals, request a new partner and give your availability.", "Should schools teach two foreign languages from an early age?", "Early exposure helps children feel comfortable with different sounds.", "Time spent on a second language could strengthen basic literacy.", "How do you practice a new language outside class?", "Would you rather receive immediate corrections or feedback after a conversation?"],
  ["market", "Your student club received a stall with no power supply at a weekend market. Email the organizer. Explain your activity, request a different stall and suggest an alternative if none is available.", "Should cities close downtown streets to cars on weekends?", "Pedestrians spend more time visiting small shops.", "Some customers depend on nearby parking.", "How do you usually choose between local shops and online stores?", "What would make you try a new business in your area?"],
  ["scholarship", "Your scholarship payment is late and rent is due. Email the financial aid office. Explain the timing, request an update and ask about temporary support.", "Should scholarships prioritize financial need over grades?", "Aid should reach students most likely to leave for financial reasons.", "Academic awards can motivate sustained effort.", "What is one way students can manage limited resources?", "Would you combine a part-time job with a demanding course schedule?"],
];
const transferOnly = new Set(['conference','language','market','scholarship']);
function scenarioItems(heldOut:boolean):Item[] {
 return scenarios.filter(([id])=>transferOnly.has(id)===heldOut).flatMap(([topic,email,debate,yes,no,first,follow])=>{
  const make=(suffix:string,task:string,question:string,passage?:string):Item=>{
   const id='studio-'+topic+'-'+suffix;
   const oral=task===TASK.interview;
   const {criterion,seconds}=FULL.find(x=>x.task===task)!;
   return {id,group:id,task,question,passage,title:task,criterion,seconds,audio:oral?{id,script:question}:undefined,
     track:oral?'speaking':'writing',kind:oral?'speech':'essay'};
  };
  return [
   make('email',TASK.email,email),
   make('discussion',TASK.discussion,'Write a contribution to the discussion. Respond to a student’s point and support your own view with a specific example.',
    'Professor: '+debate+'\n\nAlex: '+yes+'\n\nSam: '+no),
   make('interview',TASK.interview,first+' Explain with a specific example.'),
   make('followup',TASK.interview,follow+' Give a reason and a practical example.'),
  ];
 });
}
export const PRACTICE_A:Item[]=[...r,...l,...w,...s,...scenarioItems(false)];
export const RETEST:Item[]=[
 ...scenarioItems(true),
 { ...w[10],id:'retest-email-1',question:'You need an extension to return a borrowed calculator. Write an email to the equipment desk explaining why, asking for a new date, and offering a solution if the extension is unavailable.'},
 { ...w[10],id:'retest-email-2',question:'Write to your academic adviser. Ask to change a meeting to an earlier date. Explain an appointment conflict and suggest two possible times.'},
 { ...w[10],id:'retest-email-3',question:'You discovered that a required workshop overlaps with an internship interview. Write to the organizer. Explain the conflict, request a different session, and ask for a confirmation.'},
 { ...w[11],id:'retest-disc-1',passage:'Professor: Should campuses make digital textbooks the default?\n\nKai: Digital books are easier to carry.\n\nEva: I remember more from print.',question:'Give a reasoned position and respond to a classmate by adding a concrete new idea.'},
 sp('retest-repeat-1',TASK.repeat,'Check the box for equipment before selecting a time slot.',0),
 sp('retest-repeat-2',TASK.repeat,'Please tell the librarian if any pages are missing from the manual.',0),
 sp('retest-interview-1',TASK.interview,'Do you prefer to buy a meal on campus or bring one from home? Describe a reason and a practical example.',0),
 sp('retest-interview-2',TASK.interview,'Would you rather take the campus bus or walk between classes? Explain one advantage of your choice and give an example.',0),
 sp('retest-interview-3',TASK.interview,'Do you prefer asking a friend for feedback or reviewing your own work first? Explain how your choice helps you.',0),
];
export const EXAM_AUDIO = [...new Map([...PRACTICE_A,...RETEST].flatMap(i=>i.audio?[[i.audio.id,i.audio] as const]:[])).values()];
// The optional offline build embeds the exact production audio assets.
const offlineAudio=()=> (globalThis as typeof globalThis & {__BANDON_OFFLINE_AUDIO__?:Record<string,string>}).__BANDON_OFFLINE_AUDIO__;
export const audioSrc=(id:string)=>offlineAudio()?.[id] ?? import.meta.env.BASE_URL+'audio/toefl-fixed/'+id+'.mp3';
