/**
 * BandOn original TOEFL-style fixed form B. All stimuli and distractors are original.
 * Allocation follows ranges in the ETS 2026 Blueprint, not its item content
 * or adaptive scoring model: https://www.kr.ets.org/pdfs/toefl/toefl-ibt-test-specifications-2026.pdf#page=4
 */
import { TASK, type AudioCue, type Item, type Track } from './toefl2026';
type Q = [criterion:string, prompt:string, key:string, evidence:string, a:string, b:string, c:string];
const id=(key:string)=>'form-b-'+key;

function choice(track:Track,task:string,key:string,title:string,passageOrAudio:string|AudioCue,questions:Q[]):Item[]{
 const group=id(key);
 let x=0;for(const c of group)x=(x*31+c.charCodeAt(0))>>>0;
 return questions.map(([criterion,question,answer,evidence,a,b,c],i)=>{
  const options=[answer,a,b,c];const shift=(x+i)%options.length;
  return {
    id:group+'-'+(i+1),group,title,track,task,kind:'choice',criterion,question,answer,evidence,
    ...(typeof passageOrAudio==='string'?{passage:passageOrAudio}:{audio:passageOrAudio}),
    choices:[...options.slice(shift),...options.slice(0,shift)],
  };
 });
}

function gaps(key:string,title:string,annotated:string):Item[]{
 const group=id(key);
 const passage=annotated.replace(/\[([a-z]+)\|([a-z]+)\]/g,'$1$2');
 const start=passage.indexOf('.')+1, first=passage.slice(0,start);
 let n=0;
 const targets:{word:string;prefix:string;suffix:string}[]=[];
 const masked=first+passage.slice(start).replace(/[a-z]+(?:[’'][a-z]+)?/gi,(word)=>{
  n++;
  if(n%2||targets.length===10||word.length<2)return word;
  const split=Math.floor(word.length/2),prefix=word.slice(0,split),suffix=word.slice(split);
  targets.push({word,prefix,suffix});
  return '['+targets.length+': '+prefix+'＿'.repeat(suffix.length)+']';
 });
 return targets.map(({word,prefix,suffix},i)=>({
   id:group+'-'+(i+1),group,title,track:'reading',task:TASK.gap,kind:'gap',criterion:'어형·철자',
   passage:masked, question:'Complete gap '+(i+1)+': '+prefix+'＿'.repeat(suffix.length),
   answer:suffix,evidence:word,
 }));
}

const daily=(key:string,title:string,passage:string,qs:Q[])=>choice('reading',TASK.daily,'daily-'+key,title,passage,qs);
const academic=(key:string,title:string,passage:string,qs:Q[])=>choice('reading',TASK.read,'rc-'+key,title,passage,qs);
const reading:Item[]=[
 ...gaps('gap-glacier','How glacial lakes form',
   'Glaciers shape valleys over long periods. A valley can [re|tain] water after the ice [re|treats], especially when thick layers of [se|diment] form natural barriers. The water may remain behind this barrier for [cen|turies]. To reconstruct the lake’s history, geologists examine [al|ternating] bands of light and dark material. The layers often [pre|serve] traces of seasonal changes. However, a sudden [re|lease] of water can remove some of these layers and leave an [in|complete] record. Researchers therefore [com|pare] several sites before drawing a [con|clusion] about a region.'),
 ...gaps('gap-air','Measuring air temperature',
   'An outdoor thermometer should not be installed directly in sunlight. Sunlight can [ra|ise] its reading even if the surrounding air remains unheated. A small [sh|ield] blocks direct radiation while allowing air to [ci|rculate]. The sensor must also be positioned at a [con|sistent] height so the results can be [com|pared] across sites. Urban studies sometimes use several sensors because temperatures [va|ry] even across a single street. One station may be [ad|jacent] to asphalt, while another stands near [veg|etation]. Without this information, researchers risk [at|tributing] a local difference to a broader [ch|ange] in the weather.'),
 ...gaps('gap-orbit','Tracing an orbit',
   'An astronomer rarely sees a planet move through a complete orbit in one evening. Instead, the observer makes a [ser|ies] of measurements over time and [es|timates] how the object is moving. Even small errors can [dis|tort] the resulting path. To reduce these errors, instruments are [cal|ibrated] against stars whose positions are already [kn|own]. Observations made on cloudy nights may be [ex|cluded] because they do not provide [suf|ficient] detail. The remaining points are fit to a model. When the model fails to match an [in|dependent] measurement, scientists [re|vise] the fit rather than [as|sume] the unexpected result is false.'),
 ...daily('rental','Rehearsal room booking',
   'REHEARSAL ROOMS — Members may reserve a room up to seven days ahead. Bring the confirmation number to the music office; room access codes are not sent by email. On Saturdays the office closes at 4 p.m. If your session starts later, get the code before the office closes. Cancellations must be made at least 24 hours ahead to restore your weekly booking credit.',[
    ['목적','What does the notice mainly explain?','How to use the room reservation system','Members may reserve a room up to seven days ahead.','Why the music office has reduced its hours','Which instruments performers are allowed to bring','Where to request help with a damaged instrument'],
    ['세부','What must a member do to get an access code?','Go to the music office with the confirmation number','Bring the confirmation number to the music office.','Reply to the confirmation email','Ask the previous group for its code','Call the room directly on Saturday'],
    ['추론','What should someone with a 6 p.m. Saturday booking do?','Pick up the code earlier that day','If your session starts later, get the code before the office closes.','Arrive at the office shortly before 6 p.m.','Cancel the booking after the office closes','Wait for the code to be emailed']
   ]),
 ...daily('pantry','Campus pantry message',
   'Subject: Your pantry pickup\n\nYour grocery bag will be ready at the east entrance between 11 a.m. and 1 p.m. on Thursday. If you cannot come, you can ask another student to collect it. Send us their name by 9 a.m. that morning. We have reusable containers available; please bring a backpack to carry them.',[
    ['세부','Where will the grocery bag be collected?','At the east entrance','Your grocery bag will be ready at the east entrance.','At the west entrance','Inside the cafeteria','At a storage desk upstairs'],
    ['행동','What does the recipient need to do if a friend will collect the groceries?','Notify the pantry of the friend’s name by 9 a.m.','Send us their name by 9 a.m. that morning.','Have the friend call when they arrive','Move the pickup time to Friday','Ask the friend to bring a pantry receipt']
   ]),
 ...daily('lease','Bike locker rates',
   'BIKE LOCKER RENTAL\nDaily: $2, collected by 9 p.m.\nMonthly: $18, available all day; refundable key deposit $10.\nDaily users get a code at the station kiosk. Monthly users get a key at the transit office. The deposit is returned only when the key is handed back. Lost keys cost $15 to replace.',[
    ['세부','Who must pay a refundable deposit?','A monthly user','Monthly: $18, available all day; refundable key deposit $10.','Every daily user','Any rider arriving after 9 p.m.','Only users who lose their key'],
    ['추론','Why should a person hand back the key at the end of a monthly rental?','To get the deposit back','The deposit is returned only when the key is handed back.','To change a daily access code','To qualify for a free replacement key','To sign up for a second locker']
   ]),
 ...daily('garden','Seed swap instructions',
   'Bring labeled seed packets to the community greenhouse on Sunday. The swap begins at 10 a.m. and ends at noon. Each participant may take one packet immediately; for additional packets, offer a packet of your own. Bags without a plant name or harvest date may be left for sorting but cannot be traded that day. Volunteers can help identify unknown seeds after the swap.',[
    ['목적','What is this text intended to do?','Explain how to participate in a seed swap','Each participant may take one packet immediately; for additional packets, offer a packet of your own.','Help readers choose a greenhouse supplier','Describe opening hours for a nursery','Ask volunteers to water seedlings'],
    ['세부','Which packet cannot be traded right away?','A packet missing its harvest date','Bags without a plant name or harvest date may be left for sorting but cannot be traded that day.','A packet containing just one variety','A packet labeled with both the plant and date','A packet brought before the swap finishes'],
    ['추론','Who can take a packet without bringing one?','A participant choosing their first packet','Each participant may take one packet immediately.','Only volunteers who sort seeds','Anyone taking two labeled packets','Only someone who can identify unknown seeds']
   ]),
 ...academic('learning','What changes when people explain an answer?',
   'In one classroom study, all learners solved the same diagram problems. Afterwards, half wrote a short explanation of why their answer worked, and half copied a worked example. The first group performed better a week later when the new problems required the same principle in a changed setting. On questions nearly identical to the originals, the groups did about equally well. One explanation is that generating a reason forces learners to connect visible steps to a principle, while copying provides practice in recognizing the steps. The investigators warned that their result does not show that explanations are always better than examples: both groups first saw a demonstration of the principle, and both received feedback. A follow-up experiment would be needed to find out whether explanations help equally when learners are first encountering a topic.',[
    ['요지','What is the passage mainly about?','A benefit and limitation of producing one’s own explanation','The first group performed better ... when the new problems required the same principle in a changed setting.','A reason to replace all examples with diagram problems','A comparison of two ways to grade explanations','A study of memory for a single worked example'],
    ['세부','Which later questions showed an advantage for the explanation group?','Questions applying the principle in a changed setting','The first group performed better a week later when the new problems required the same principle in a changed setting.','Exactly repeated questions','Questions with no related principle','Questions graded immediately after practice'],
    ['추론','Why might copying be enough for nearly identical questions?','Recognizing the practiced steps may be sufficient','Copying provides practice in recognizing the steps.','Copying gave the second group more feedback','Nearly identical tasks require inventing a new principle','Copying prevents people from recognizing familiar diagrams'],
    ['어휘','What does “generating” most nearly mean in this context?','Producing','Generating a reason forces learners to connect visible steps to a principle.','Judging','Memorizing','Removing'],
    ['글의 기능','Why does the writer mention the initial demonstration?','To limit how broadly the finding can be applied','Both groups first saw a demonstration of the principle, and both received feedback.','To explain why one group received extra training','To identify a test that occurred one week later','To show that copied examples provided no information']
   ]),
 ...academic('pollinator','Short-lived farms for insects',
   'Ecologists describing a city’s pollinators sometimes count how many insects enter flower beds. The number is easy to observe, but it does not reveal whether insects can remain in the area for an entire season. A bed planted with one showy species may produce abundant blooms for two weeks and almost none for the following month. A less conspicuous bed with staggered flowering periods can offer fewer blooms at any one moment but provide a steadier food supply. In a trial, researchers marked insects and revisited the same sites through spring and summer. Both kinds of bed initially attracted many insects, but the staggered beds attracted a broader mix over the full observation period. The finding suggests that managers should consider the timing of flowers as well as their abundance when choosing which plants to buy.',[
    ['요지','What principle does the passage emphasize?','Planting should consider when flowers are available, not just how many are present','Managers should consider the timing of flowers as well as their abundance.','Planting should prioritize a single colorful species','Pollinator monitoring should use only short observation periods','Gardeners should avoid marking insects that visit a bed'],
    ['세부','What did researchers do during the trial?','They revisited the same sites during spring and summer','Researchers marked insects and revisited the same sites through spring and summer.','They removed all insects from two of the sites','They measured flower color using sensors','They planted the sites only after summer'],
    ['추론','Why might a one-day count favor a single-species bed?','The count might occur during its brief period of abundant blooms','A bed planted with one showy species may produce abundant blooms for two weeks and almost none for the following month.','The researchers might count only marked insects','The single-species bed offers food for the whole year','The staggered bed cannot attract insects at the start of spring'],
    ['어휘','What does “conspicuous” most nearly mean?','Noticeable','A less conspicuous bed ... can offer fewer blooms at any one moment.','Costly','Unusual','Temporary'],
    ['글의 기능','Why does the passage contrast two weeks with the following month?','To illustrate how a high short-term count can hide a later food gap','A bed planted with one showy species may produce abundant blooms for two weeks and almost none for the following month.','To explain why spring surveys always last six weeks','To describe how long ecologists kept individual insects','To show that pollinators cannot find single-species beds']
   ]),
];

const cue=(key:string,script:string|string[]):AudioCue=>({
 id:id(key),script:Array.isArray(script)?script.join(' '):script,
 ...(Array.isArray(script)?{dialogue:script}:{}),
});
const lc=(task:string,key:string,title:string,script:string|string[],qs:Q[])=>
 choice('listening',task,'lc-'+key,title,cue('lc-'+key,script),qs);

const replies:[string,string,string,string,string][]=[
 ['Is this the line for passport photos?','Yes, the photo desk is just beyond the counter.','Yes, you can send the photo on Tuesday.','No, I left my passport at home.','No, the bus is due in ten minutes.'],
 ['You haven’t finished with the microscope yet, have you?','Not yet. I need another five minutes.','Yes, it took me five minutes to walk here.','Not since the optics workshop moved rooms.','No, we can order a second one tomorrow.'],
 ['Could I get this document bound by three?','Yes, if you leave it with us before noon.','I sent her a copy at three yesterday.','We usually charge per photocopied page.','You should read the first three pages.'],
 ['Any chance you have a spare ticket for the recital?','Actually, yes. My roommate can’t make it.','The recital starts a little after seven.','I haven’t heard that piece before.','Yes, I reserved a seat in the front row.'],
 ['Would an extra day to finish the review help?','Definitely. I could send it on Thursday instead.','I’m free the day after the seminar.','The reviewer pointed out three main issues.','I read that article on the train.'],
 ['I must have left my water bottle in the studio.','Check with reception. They keep items people leave behind.','The studio is closed for painting every summer.','I filled mine up before rehearsal.','You can bring your bottle into the studio.'],
 ['Which of these forms do I give to my supervisor?','The blue one. Keep the white copy for your records.','Your supervisor left the office an hour ago.','I received a blue envelope this morning.','I’ve already met the new supervisor twice.'],
 ['Would you be able to take notes for me in today’s class?','Sure. I’ll share them with you afterward.','Read the notes from yesterday before class.','No, I already took that class last semester.','There are two notebooks on the back table.'],
 ['I don’t suppose you know how to change the printer settings.','Try opening the menu marked “Preferences.”','The new printer is much quieter.','Yes, I changed my class settings last week.','They’re bringing replacement paper tomorrow.'],
 ['Wasn’t there supposed to be a break before the second talk?','There was, but the first speaker ran over time.','The second talk was about urban history.','Yes, I brought a notebook to the first talk.','The speaker will take questions at the end.'],
 ['Do you need me to bring anything to the interview?','Just your student ID. We have the rest here.','The interview panel appreciated your application.','I can meet you after your interview.','You left your ID in your jacket yesterday.'],
 ['I can’t tell whether this map is up to date.','Look at the revision date in the bottom corner.','The map shows three bus stops along the river.','The oldest building is across from the library.','No, I don’t have a longer map.'],
 ['I’d rather meet at the café than in your office.','That works. Let’s meet by the front window.','I left the office as soon as I got your message.','Yes, the coffee machine needs a new filter.','There’s a desk by the main office window.'],
 ['Would you mind if I moved this chair a bit closer?','Go ahead. I’m not using it.','I sat by the door at the last meeting.','The spare chairs were delivered yesterday.','I moved to an apartment closer to class.'],
 ['We may need to postpone the rehearsal unless the heater is repaired.','Should we reserve another room just in case?','I practiced the last scene after rehearsal.','Yes, I compared two kinds of heaters.','I’ll bring the script we used last week.'],
 ['Can the guide accommodate another person in our group?','Probably, but confirm it with the visitor desk first.','The guide once worked at a larger museum.','We’ll review this chapter in a group tomorrow.','I bought the guidebook at the airport.'],
 ['Did you get a chance to look over my draft?','I read the introduction, but I haven’t reached the rest yet.','I received your schedule late last night.','I planned to submit my own draft on Friday.','It’s possible to draft a message without sending it.'],
];

const conversations:[string,string,string[],Q[]][]=[
 ['exhibit','Labeling a student exhibit',[
   'I noticed the display labels for our ceramics are still handwritten. The exhibit opens tomorrow morning. Are we supposed to use them as they are?',
   'No, I used those as placeholders while the print office checked the dimensions. They can print the main labels this afternoon, but they need the final descriptions by one.',
   'Two pieces do not have titles yet. I can reach one artist before lunch, but the other is working off campus until evening.',
   'Use the inventory number for that piece on the temporary label. We can replace just that label when the artist replies. Send the completed descriptions first so printing can start.',
 ],[
   ['목적','Why does the student ask about the handwritten labels?','The exhibit opens soon and the student wants to know whether the labels are final','Are we supposed to use them as they are?','The inventory numbers disagree with the artists’ names','The student wants to redesign the display cases','The print office has lost two ceramic pieces'],
   ['행동','What should the student send before the deadline?','The descriptions that are already complete','Send the completed descriptions first so printing can start.','Only the two titles that are currently missing','Photographs of all the handwritten signs','The print office’s dimension requirements'],
 ]],
 ['book','An unexpected library hold',[
   'I received an email saying the atlas I requested is ready, but I’m heading to a field site and won’t be back until Thursday.',
   'We normally keep holds for two days. Because you’re working on a course trip, we can extend that to Friday. I just need to add a note to the request.',
   'Thanks. I need the street plans for my project, so could you have a look and see whether that volume includes the district around the old canal?',
   'The atlas covers the whole city, but that district is in a foldout at the back. I’ll ask the desk staff to check that the foldout is still inside before you come.',
 ],[
   ['행동','What change does the staff member offer to make?','Keep the atlas available until Friday','We can extend that to Friday.','Send the atlas to a field site','Reserve a second copy at another library','Move the identification maps to the front'],
   ['세부','Where are the plans for the canal district?','In a foldout at the back of the atlas','That district is in a foldout at the back.','In a booklet that accompanies the atlas','At the front of a different volume','On an updated map at the field site'],
 ]],
 ['sensors','Rescheduling a campus survey',[
   'We were going to install the pedestrian counters outside the stadium today, but the maintenance crew has closed the entire east path.',
   'Could we move them to the south path instead? It connects to the dining hall, so there should be enough foot traffic.',
   'Our comparison data is all from the east path. Changing locations would make it hard to know whether differences come from the weather or the different users.',
   'In that case wait until the path reopens. Let’s use this afternoon to check that both counters record the same result when tested side by side.',
 ],[
   ['추론','Why does the speaker object to using the south path?','Results from that path would not be directly comparable to earlier data','Our comparison data is all from the east path.','The stadium staff would close it too','The dining hall has almost no pedestrian traffic','The counters only work outdoors at the east gate'],
   ['행동','What will the researchers most likely do that afternoon?','Check whether the counters agree under the same test conditions','Check that both counters record the same result when tested side by side.','Ask dining hall visitors about the weather','Deploy the counters on the south path','Collect another full set of comparison data from the east path'],
 ]],
 ['volunteering','A volunteer’s shift',[
   'I signed up for two hours at the neighborhood reading festival. I chose the children’s table, but I haven’t worked with visitors before.',
   'That’s fine. You’ll pair with someone who has. The only thing that’s changed is the first half hour: the children’s books are arriving late, so you’ll help direct visitors at the entrance.',
   'Can I take a look at the schedule in advance? I’m not sure where the other events are.',
   'The copy I have shows last year’s rooms. Come to the entrance ten minutes early and I’ll give you the new one with a floor plan.',
 ],[
   ['세부','What will the volunteer do first?','Direct people arriving at the festival','The children’s books are arriving late, so you’ll help direct visitors at the entrance.','Set up the tables with children’s books','Train a new volunteer at the reading table','Print a set of labels for the books'],
   ['추론','Why does the second speaker not send the current schedule?','Its room information is outdated','The copy I have shows last year’s rooms.','It is readable only at the reading table','It contains confidential visitor information','It does not list the volunteer’s full name'],
 ]],
 ['phone','A failed phone repair',[
   'I had a technician replace my phone’s battery last week. It stopped shutting down, but now the battery indicator stays at forty percent for hours, then suddenly drops.',
   'That can happen when a phone hasn’t measured the new battery’s full range yet. Before we open the case again, try one complete charge and use the phone normally until it prompts you to recharge.',
   'If the indicator still jumps after that, will the repair be covered? I only brought a picture of the receipt.',
   'The picture is enough. If it happens again, make an appointment under the existing work order rather than opening a new repair request.',
 ],[
   ['추론','Why does the technician recommend a full charge first?','The phone may need to relearn the battery’s usable range','A phone hasn’t measured the new battery’s full range yet.','The receipt will appear only after a charge','The new battery is incompatible with the phone','A second repair cannot be opened until all files are deleted'],
   ['행동','What should the customer do if the problem persists?','Book a visit linked to the original repair order','Make an appointment under the existing work order.','Replace the battery independently','Buy an additional battery charger','Return without any other documentation'],
 ]],
];

const announcements:[string,string,string,Q[]][]=[
 ['water','Refill station notice',
  'An update for everyone using Bell Hall this afternoon. The water refill stations on the second and third floors are out of service until four while the maintenance team replaces their filters. The first-floor station next to the loading entrance remains open. If you have a class on an upper floor, leave extra time before the session to get water. The vending machines are operating as usual.',[
   ['요지','What is the main topic of the announcement?','Temporary changes to the building’s refill stations','The water refill stations on the second and third floors are out of service until four.','A change in prices at the vending machines','A new first-floor classroom','A safety issue at the loading entrance'],
   ['세부','Which refill station can visitors use?','The first-floor station beside the loading entrance','The first-floor station next to the loading entrance remains open.','The one on the second floor near the classrooms','Any station except the one on the third floor','The one outside Bell Hall beside the vending machines'],
 ]],
 ['poster','Poster session setup',
  'Before you leave today, a note for Friday’s poster presenters. Check in with the student assistants between one thirty and two. The boards are arranged by project number, not by last name. Materials to attach the posters will be on each board. Anyone who needs an electrical outlet for a laptop should tell the assistants at check-in so they can assign a board near the wall.',[
   ['요지','Who is this announcement for?','People presenting posters on Friday','A note for Friday’s poster presenters.','Assistants teaching a laptop workshop','Students taking down the boards','Visitors buying tickets at the door'],
   ['행동','What should a presenter who needs to plug in a laptop do?','Tell the assistants when checking in','Anyone who needs an electrical outlet ... should tell the assistants at check-in.','Reserve a computer a day earlier','Bring their own display board','Change their project number at the board'],
 ]],
 ['route','Photography walk update',
  'Welcome to the photography walk. We will stay out of the station plaza because a market is blocking the usual route. We’ll begin at the river steps instead, then come back through the old station hall. If you plan to join us halfway, wait by the clock in the hall at eleven fifteen. Do not wait outside: the group will come through the side entrance.',[
   ['요지','Why is the group changing its usual route?','A market is occupying the station plaza','A market is blocking the usual route.','The river steps are unsafe','The old station hall is closing for repairs','The group has run out of cameras'],
   ['세부','Where should late arrivals wait?','Inside the station hall near the clock','Wait by the clock in the hall at eleven fifteen.','Outside the market in the plaza','At the bottom of the river steps','At the station’s side entrance outdoors'],
 ]],
 ['returns','Equipment return schedule',
  'A reminder for students borrowing art department equipment: the return counter will close at three on Wednesday for inventory. Anything due that afternoon can be returned by ten on Thursday without a late fee. The extension does not apply to items already overdue. Before leaving a kit on Thursday, check that the smaller pieces are inside and ask the attendant to confirm the return.',[
   ['세부','Who may return equipment on Thursday without a late fee?','Students whose items are due Wednesday afternoon','Anything due that afternoon can be returned by ten on Thursday without a late fee.','Anyone who already owes a late fee','Only students borrowing a kit on Thursday','Anyone returning an item next Friday'],
   ['행동','What should students do when they return a kit?','Check its contents and get the return confirmed','Check that the smaller pieces are inside and ask the attendant to confirm the return.','Replace its smaller pieces with new supplies','Leave it outside before the counter opens','Pay the inventory team to check it later'],
 ]],
];

const talks:[string,string,string,Q[]][]=[
 ['ice','Testing what an ice core represents',
  'An ice core is a long cylinder drilled from a glacier. It may contain tiny air bubbles that preserve information about the atmosphere. But the age of a bubble is not necessarily the age of the surrounding ice. Snow settles first, and for a while air can still move through the spaces among snow crystals. Only when compression closes those spaces is a sample of air trapped. The difference is usually greater at places where little new snow falls each year, because the snow takes longer to become compact. A scientist who wants an accurate timeline therefore estimates the age of the gas separately. Comparing bubbles with a dated layer of volcanic ash without this adjustment can make the apparent timing of atmospheric changes misleading.',
  [
   ['요지','What is the talk mainly about?','Why the air in an ice core and the surrounding ice can differ in age','The age of a bubble is not necessarily the age of the surrounding ice.','How to distinguish ash from small snow crystals','Why glaciers all form at the same rate','How volcanic activity creates air bubbles'],
   ['세부','When does an air sample become trapped?','After compression closes the spaces between snow crystals','Only when compression closes those spaces is a sample of air trapped.','As soon as snow first lands on the surface','When volcanic ash covers the top of the glacier','After scientists remove the core from the glacier'],
   ['추론','What could happen if scientists used the snow date for the gas at a low-snowfall site?','They could assign an incorrect date to a change in the atmosphere','Comparing bubbles with a dated layer of volcanic ash without this adjustment can make the apparent timing ... misleading.','They would identify a larger number of volcanic layers','They would measure the snow falling at that site more precisely','They could no longer drill into the surrounding ice'],
   ['글의 기능','Why does the lecturer mention a dated ash layer?','To illustrate a comparison that requires an age adjustment','Comparing bubbles with a dated layer of volcanic ash without this adjustment ...','To show that ash prevents air from entering snow','To identify the most reliable way to measure snowfall now','To explain how to take a cylinder out of a glacier'],
  ]],
 ['street','What a pedestrian shortcut measures',
  'Urban planners occasionally see a narrow trail worn across a lawn where the mapped sidewalks turn a corner. The trail is called a desire path. It offers more than evidence that some people dislike a long walk. Its ends can reveal which destinations people are trying to connect, and its direction can show where the official network makes a common trip awkward. Still, a visible trail is not a count of everyone who wants a connection. For example, people using wheelchairs or pushing carts may continue on the paved route even if it is much longer. In one project, planners counted both trail and sidewalk users and asked each group where they were headed. They used those answers to place a new path with a gentle slope rather than merely paving the existing trail.',
  [
   ['요지','What does the talk mainly explain?','How to use informal trails as evidence without overlooking some travelers','A visible trail is not a count of everyone who wants a connection.','Why all pedestrian networks should avoid corners','How to prevent anyone from crossing public lawns','When sidewalk repairs require a traffic count'],
   ['세부','What information did the planners ask travelers for?','Where they were going','They ... asked each group where they were headed.','How much they would pay for repairs','How often they had used the train','When the lawn was last planted'],
   ['추론','Why might paving the visible trail alone be a poor solution?','Its existing route may not be usable by some people who need the connection','People using wheelchairs or pushing carts may continue on the paved route even if it is much longer.','Trail users may not know which destinations are nearby','Formal paths are more expensive in every location','The city may count too many cyclists on the sidewalks'],
   ['글의 기능','Why does the lecturer mention wheelchairs and carts?','To give examples of users who may be underrepresented on the trail','People using wheelchairs or pushing carts may continue on the paved route.','To explain why the study did not count sidewalk users','To recommend a shorter route specifically for delivery carts','To show that trail users prefer riding to walking'],
  ]],
 ['color','Why paint flakes tell partial stories',
  'When a conservation team examines an old building, they can sometimes find strips of paint preserved behind a later doorway or below a bracket. The lowest surviving color is often the oldest one in that particular location, but it is not necessarily the first color ever used on the building. Earlier restorers might have scraped a damaged section completely. A sheltered corner, on the other hand, can preserve years of repainting that are missing from a wall exposed to rain. In one restoration, samples from the front wall suggested the hall was originally green. A second series of samples sheltered by a railing contained a white layer below the green. Rather than treating the new sample as proof that every room was white, the team recorded how the evidence differed across sites. It recommended investigating covered areas in other rooms before settling on a building-wide history.',
  [
   ['요지','What is the main idea of the talk?','Evidence from more than one location is needed to reconstruct an old color scheme','The team recorded how the evidence differed across sites.','Protected paint should always be removed first','Most historical buildings were once painted green','Building owners should repaint all rooms the same way'],
   ['세부','Where did researchers find the white layer?','At a place sheltered by a railing','Samples sheltered by a railing contained a white layer below the green.','Behind a newly installed bracket on the front wall','In every room beneath the top coat','On the only wall exposed to the rain'],
   ['추론','Why might the earliest surviving layer on one wall not be the original one?','An earlier layer may have been completely removed','Earlier restorers might have scraped a damaged section completely.','A record of every repainting is usually filed centrally','The upper coats always blend into a transparent finish','Sheltered places experience more erosion than exposed walls'],
   ['글의 기능','What does the example of white beneath green illustrate?','An additional sample can revise an initial interpretation without establishing a universal conclusion','Rather than treating the new sample as proof that every room was white, the team recorded how the evidence differed across sites.','Differences caused by the time of day when colors are recorded','A reliable procedure for removing all historical paint','Evidence that the two layers were put on at exactly the same time'],
  ]],
];

const listening:Item[]=[
 ...replies.flatMap(([script,answer,a,b,c],i)=>lc(TASK.reply,'reply-'+(i+1),'Listen and choose a response',script,[
   ['응답 적절성','Choose the most appropriate response.',answer,script,a,b,c],
 ])),
 ...conversations.flatMap(([key,title,script,qs])=>lc(TASK.conversation,key,title,script,qs)),
 ...announcements.flatMap(([key,title,script,qs])=>lc(TASK.notice,key,title,script,qs)),
 ...talks.flatMap(([key,title,script,qs])=>lc(TASK.talk,key,title,script,qs)),
];

function order(index:number,question:string,answer:string,distractors?:string[]):Item{
 // The optional extra tile is carried separately from the answer and ignored by
 // clients that don't yet offer distractors. The answer is never inferred from
 // the display order.
 return {id:id('wr-order-'+index),group:id('wr-build'),track:'writing',kind:'order',
   task:TASK.build,title:TASK.build,question,answer,criterion:'문장 구조',
   ...(distractors?{choices:distractors}:{}),
 };
}
const writing:Item[]=[
 order(1,'Did you remember to bring the spare key?','I left it in the top drawer.', ['on']),
 order(2,'How did you find the right exit?','A guard showed me which door to use.', ['what']),
 order(3,'Why was the recording difficult to hear?','The microphone that we borrowed was not working.', ['were']),
 order(4,'Can you check if the advisor is still available?','I will find out when her last meeting ends.', ['does']),
 order(5,'Did the bus leave before you arrived?','It had already left when I reached the stop.', ['has']),
 order(6,'What would you do with a larger storage room?','If we had more space, we could keep both shelves.', ['will']),
 order(7,'How can I see the old program notes?','They can be requested from the archive desk.', ['request']),
 order(8,'Did you decide which courses to compare?','We chose one that included a practical workshop.', ['include']),
 order(9,'Would it be possible to use the room on Friday?','Could you tell me whether the instructor has reserved it?', ['did']),
 order(10,'Why is this box separate from the others?','The materials in that box are still being counted.', ['counting']),
 {
  id:id('wr-email'),group:id('wr-email'),track:'writing',kind:'essay',task:TASK.email,title:TASK.email,
  question:'You agreed to collect supplies for a project meeting. The supplier now says the supplies will arrive after the meeting. Write an email to your project supervisor.\n• Explain what changed.\n• Describe how this affects the meeting.\n• Propose a practical way to continue the work.',
  criterion:'목적·요청·어조',seconds:420,
 },
 {
  id:id('wr-discussion'),group:id('wr-discussion'),track:'writing',kind:'essay',task:TASK.discussion,title:'Academic Discussion',
  passage:'Professor Yoon: Suppose a university wants to encourage more students to try public speaking. Should it offer brief optional workshops, or require every first-year student to give a short presentation in a course?\n\nSofia: Optional workshops give students a low-pressure place to build confidence before a grade is involved.\n\nAmir: A required course assignment is fairer because students who are busiest may not attend an optional workshop.',
  question:'Contribute to the discussion. Express and support your opinion. Respond to a relevant point or add a concrete example in your own words.',
  criterion:'입장·근거·전개',seconds:600,
 },
];

const repeatLines=[
 'Welcome to the campus food market.',
 'Look for the weekly specials near the entrance.',
 'Bring empty jars if you want to buy dried fruit.',
 'The cashier can explain how to weigh vegetables without the bags.',
 'Students who sign up before noon can help at the tasting table.',
 'If a label does not show the full price, please ask a volunteer before you pay.',
 'After collecting your order, check that the name on each container matches the name on your receipt.',
];
const interviewLines=[
 'Our campus is studying how students use shared work spaces. What kind of place do you usually choose when you need to concentrate, and why?',
 'Think of a time when a shared work space did not work well for you. What was the problem, and what did you do about it?',
 'Some campuses reserve certain rooms for silent work and other rooms for discussion. Do you think separating these uses is a good idea? Explain your answer.',
 'Suppose your campus could either extend evening hours for existing spaces or build one new study room. Which change would help more students, and why?',
];

function speech(script:string,index:number,task:string):Item{
 const repeat=task===TASK.repeat;
 const token=id((repeat?'sp-repeat-':'sp-interview-')+(index+1));
 return {id:token,group:id(repeat?'sp-repeat':'sp-interview'),track:'speaking',task,kind:'speech',
  title:repeat?'Campus food market':'Campus work spaces',
  question:script,audio:{id:token,script},seconds:repeat?(index<3?10:12):45,
  criterion:repeat?'누락·대치·순서':'과제 충족·전개',
 };
}
const speaking:Item[]=[
 ...repeatLines.map((script,i)=>speech(script,i,TASK.repeat)),
 ...interviewLines.map((script,i)=>speech(script,i,TASK.interview)),
];

export const FORM_B:Item[]=[...reading,...listening,...writing,...speaking];
export const FORM_B_AUDIO:AudioCue[]=[...new Map(FORM_B.flatMap(i=>i.audio?[[i.audio.id,i.audio] as const]:[])).values()];

/** Separate original practice stimuli. None of these appear on either mock or in a reserved retest. */
const practiceListen=(task:string,key:string,title:string,script:string|string[],qs:Q[])=>
 choice('listening',task,'practice-'+key,title,cue('practice-'+key,script),qs);
const practiceWriting=(slot:string,task:string,kind:'essay'|'order',question:string,answer?:string,passage?:string):Item=>({
 id:id('practice-'+slot),group:id('practice-'+slot),track:'writing',task,title:task,kind,question,answer,passage,
 criterion:task===TASK.email?'목적·요청·어조':task===TASK.discussion?'입장·근거·전개':'문장 구조',
 seconds:task===TASK.email?420:task===TASK.discussion?600:undefined,
});
const practiceSpeaking=(slot:string,task:string,script:string):Item=>{
 const itemId=id('practice-'+slot);
 return { id:itemId,group:itemId,track:'speaking',task,kind:'speech',title:task,question:script,
   audio:{id:itemId,script},seconds:task===TASK.interview?45:12,
   criterion:task===TASK.interview?'과제 충족·전개':'누락·대치·순서',
 };
};
export const FORM_B_PRACTICE:Item[]=[
 ...gaps('practice-gap-tide','Why tides need local measurements',
   'Ocean tides do not reach every port at the same hour. Deep channels let water move rapidly, while shallow bays tend to slow its progress and sometimes change the height of the incoming tide. Shipping offices often use local gauges as well as regional forecasts. A gauge records the actual water level near a dock. Over several years, its record can show how local conditions depart from a predicted pattern. Strong winds and recent rain can still create unusual readings. Officials note such events so that one storm does not distort a season’s summary.'),
 ...choice('reading',TASK.daily,'practice-daily-keys','Study carrel key pickup',
   'Individual study carrels are available in Rowan Library. You can pick up a key at the help desk after showing a booking confirmation. If you arrive more than fifteen minutes after the beginning of your booking, the key may be issued to a person on the waiting list. Bags cannot be left overnight. Return the key before leaving the building.',[
    ['목적','What does the text mainly explain?','The rules for using reservable study carrels','You can pick up a key at the help desk after showing a booking confirmation.','How to replace a broken bag','The waiting time for a new library card','Which offices stay open overnight'],
    ['세부','What must a borrower show to collect a key?','A booking confirmation','Showing a booking confirmation.','A receipt for a lost bag','A printed copy of the waiting list','A carrel’s room number'],
    ['추론','What might happen if a borrower arrives twenty minutes late?','The key may already have been given to someone else','If you arrive more than fifteen minutes ... the key may be issued to a person on the waiting list.','The borrower automatically moves to the first place on the list','The borrower can use the carrel until the following day','The library will deliver the key to the borrower'],
 ]),
 ...choice('reading',TASK.read,'practice-rc-book', 'How novel pages were dated',
   'A historian estimating when a novel was revised cannot always rely on the date printed on its cover. An edition may have reused an older cover design or added a title page to sheets that were already printed. In one case, a researcher compared the paper in different copies. Most pages shared a pattern from one mill, but several pages used paper marked by a mill that opened later. Those pages also contained altered passages. Taken together, the material difference and the changed text suggested that a publisher replaced particular sheets rather than reprinting the entire volume. The researcher could not determine whether the author approved the changes, because the surviving documents did not trace the publisher’s decisions.',[
    ['요지','What is the passage mainly about?','How physical evidence can reveal partial revisions to printed books','The material difference and the changed text suggested that a publisher replaced particular sheets.','Why authors always approve revised manuscripts','How new paper mills found customers','Why the date on a book cover is never visible'],
    ['세부','What was different about several pages in the copies?','The pages used paper made by a mill that opened later','Several pages used paper marked by a mill that opened later.','They preserved the same wording in every copy','They were printed only on the backs of the covers','They contained a signed letter from the author'],
    ['추론','What question remained unanswered?','Whether the author agreed to the changes','The researcher could not determine whether the author approved the changes.','Whether any altered passages actually existed','Whether the paper came from more than one mill','Whether cover designs can be reused'],
 ]),
 ...practiceListen(TASK.reply,'reply-lab','Choose an appropriate reply','Could you let me know when you’re done with the scanner?',[
  ['응답 적절성','Choose the most appropriate response.','Sure. I’ll message you as soon as I finish.','Could you let me know when you’re done with the scanner?','I found those documents last week.','The office reopens after lunch.','She replaced the scanning software.'],
 ]),
 ...practiceListen(TASK.reply,'reply-tour','Choose an appropriate reply','Apparently we need a reservation even for the free garden tour.',[
  ['응답 적절성','Choose the most appropriate response.','Then let’s check if there are any places left for Sunday.','We need a reservation even for the free garden tour.','I already paid for the new seeds.','The path was muddy after the rain.','The afternoon tour used to be longer.'],
 ]),
 ...practiceListen(TASK.conversation,'conv-gallery','Returning printmaking tools',[
  'I booked the studio for Thursday, but I have to return the printmaking tools by Wednesday afternoon.',
  'The booking includes a small tool set. If you only need the rollers, return the set you have now and use the studio’s set on Thursday.',
  'I was also hoping to make a wider print. Does the studio stock a roller wider than ten centimeters?',
  'Not usually, but the media room has one. I’ll send you their extension, so you can ask whether it’s free before you come.',
 ],[
  ['행동','What does the staff member suggest doing on Wednesday?','Returning the currently borrowed set of tools','Return the set you have now and use the studio’s set on Thursday.','Moving the studio booking to the media room','Taking a wider roller from the equipment shelf','Sending the print to another artist'],
  ['세부','Which equipment might need to be reserved separately?','A wider roller','The media room has one. ... Ask whether it’s free before you come.','A small studio tool set','An ordinary roller supplied with the studio','A recording device'],
 ]),
 ...practiceListen(TASK.notice,'ann-tennis','Court resurfacing',
  'The two tennis courts beside the field house will be closed next Monday and Tuesday while workers repair the playing surface. Anyone who has a reservation on either day will receive a message offering the same time on one of the west courts. If that time is no longer convenient, use the link in the message to select a later date.',[
  ['요지','What is the main purpose of this announcement?','To explain a court closure and reservation change','The two tennis courts beside the field house will be closed next Monday and Tuesday.','To require players to buy new equipment','To announce a change in coaching staff','To advertise a new field house'],
  ['행동','How can players choose a later booking date?','By following the link in the message','Use the link in the message to select a later date.','By calling the repair team','By visiting the closed courts in person','By applying for a different club membership'],
 ]),
 ...practiceListen(TASK.talk,'talk-cheese','Why a rind forms',
  'Aging cheese is not just a matter of leaving it in a cool room. What happens at the surface depends partly on how moisture moves. If the surface dries too quickly, a hard outer layer may form while the center remains much softer. If the air stays very humid and still, excess moisture can collect in particular areas. Producers therefore pay attention to both humidity and air movement. In a small study, researchers aged equal-sized wheels in two rooms at the same temperature. Wheels in the room with gentle air circulation had more uniform surfaces. The finding does not imply that stronger airflow is always better. Too much airflow can dry the surface faster than desired.',[
  ['요지','What is the lecture mainly about?','How the conditions around cheese affect its surface as it ages','Producers therefore pay attention to both humidity and air movement.','Why fresh cheese must be stored at a warm temperature','Whether producers can sell cheese without a label','How producers measure the size of a wheel'],
  ['추론','What would the speaker likely say about using a much more powerful fan?','It could cause the surface to dry too quickly','Too much airflow can dry the surface faster than desired.','It would make all kinds of cheese more uniform','It would have no effect if the room stayed cool','It would prevent any movement of moisture'],
 ]),
 practiceWriting('build-1',TASK.build,'order','Have you heard whether the orientation is still happening?','I have not received any updates this morning.'),
 practiceWriting('build-2',TASK.build,'order','Where can we collect the finished models?','The models are kept in the cabinet near the door.'),
 practiceWriting('build-3',TASK.build,'order','Did the instructor let people leave early?','We were allowed to leave after submitting the worksheet.'),
 practiceWriting('writing-email',TASK.email,'essay','You left a library book in a campus meeting room after an evening event. Write to the building supervisor. Identify the book and when you left it, explain why you need it back soon, and suggest a time or method for collection.'),
 practiceWriting('writing-discussion',TASK.discussion,'essay','Contribute your opinion in your own words. Explain a specific benefit or drawback and respond to one relevant point.',undefined,
  'Professor: Should universities give first-year students a fixed weekly study period on the timetable?\n\nInez: A shared time helps students coordinate meetings without cutting into evening jobs.\n\nDaniel: A fixed hour may work poorly for students with jobs or family duties.'),
 practiceSpeaking('repeat-1',TASK.repeat,'Keep your receipt until the equipment has been inspected.'),
 practiceSpeaking('repeat-2',TASK.repeat,'If you cannot pick up your order today, ask the office to hold it until noon tomorrow.'),
 practiceSpeaking('interview-1',TASK.interview,'Do you prefer to receive comments on an assignment privately or discuss them with a small group? Give a specific reason.'),
 practiceSpeaking('interview-2',TASK.interview,'Tell me about a time you reorganized a schedule after an unexpected change. What did you do, and why?'),
];
export const FORM_B_PRACTICE_AUDIO:AudioCue[]=[...new Map(FORM_B_PRACTICE.flatMap(i=>i.audio?[[i.audio.id,i.audio] as const]:[])).values()];
