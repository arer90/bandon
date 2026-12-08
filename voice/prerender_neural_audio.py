# /// script
# requires-python = ">=3.10"
# dependencies = ["edge-tts>=7.0.0"]
# ///
"""Pre-renders all BandOn LC & Speaking exam tracks into ultra-natural human MP3s in public/audio/."""
import asyncio
from pathlib import Path
import edge_tts

OUT_DIR = Path(__file__).resolve().parent.parent / "public" / "audio"
OUT_DIR.mkdir(parents=True, exist_ok=True)

TRACKS = [
    (
        "toefl_vent_lecture.mp3",
        "en-US-AndrewMultilingualNeural",
        "Today in marine biology, let's examine deep-sea hydrothermal vents discovered along mid-ocean ridges. "
        "Because sunlight never penetrates below a thousand meters, students often assume no complex ecosystem can thrive there. "
        "Actually, instead of photosynthesis, vent bacteria rely on chemosynthesis—converting hydrogen sulfide gas from volcanic fissures into organic nutrients. "
        "Notice two key adaptations in giant tube worms living around these vents: first, they have no mouth or digestive tract at all; "
        "second, their bright red plumes absorb sulfide and deliver it directly to symbiotic bacteria inside their bodies. "
        "Remember this contrast for the quiz—photosynthesis uses solar energy, whereas vent ecosystems run entirely on chemical energy from Earth's crust.",
    ),
    (
        "toefl_campus_shift.mp3",
        "en-US-AndrewMultilingualNeural",
        "Let's schedule the atmospheric optics briefing for Tuesday at 2 PM in Hall B. "
        "Oh—wait, actually, Professor Lin booked Hall B for freshman lab orientation until 3:30. "
        "Let's keep the 2 PM slot, but shift it over to Science Annex Room 204 instead.",
    ),
    (
        "ielts_room_booking.mp3",
        "en-GB-SoniaNeural",
        "Right, I have booked your study induction for Thursday in Room 108—oh, sorry, my mistake, 108 is being painted this week. "
        "We have moved it to Room 214 on the second floor instead.",
    ),
    (
        "ielts_bioacoustics_lecture.mp3",
        "en-GB-RyanNeural",
        "In Part 4 today, we turn to marine bioacoustics—specifically, how commercial shipping noise interferes with baleen whale migration. "
        "Low-frequency engine rumble travels hundreds of kilometres underwater, overlapping directly with the frequency band whales use to locate breeding partners. "
        "Recent trials off the Scottish coast showed that reducing vessel speed by just 15 percent lowered underwater acoustic intensity by nearly 40 percent, while also cutting fuel consumption. "
        "Keep in mind that policymakers initially worried slower transit would disrupt port schedules, yet coordinated arrival slots offset most of the delay.",
    ),
    (
        "toefl_sp_interview_1.mp3",
        "en-US-AvaMultilingualNeural",
        "Could you share one project from your university or work experience where data changed your original plan?",
    ),
    (
        "toefl_sp_repeat_1.mp3",
        "en-US-AndrewMultilingualNeural",
        "Please repeat after the speaker: The atmospheric optics seminar has been moved to Science Annex Room 204 at two o'clock.",
    ),
    (
        "ielts_sp_part3_1.mp3",
        "en-GB-RyanNeural",
        "Many cities are replacing car lanes with bike paths and solar bus shelters. Do you think residents willingly accept higher short-term taxes for greener infrastructure?",
    ),
    (
        "diag_sp_prompt.mp3",
        "en-US-AvaMultilingualNeural",
        "Describe one project or experience where new evidence changed your original decision.",
    ),
    (
        "diag_lc_form_b.mp3",
        "en-GB-RyanNeural",
        "In urban ecology today, notice how European blackbirds adapt their dawn chorus in noisy city centers. "
        "Because low-frequency traffic rumble masks lower pitches, city birds shift their songs upward in frequency and sing earlier—before rush hour peaks. "
        "While that acoustic shift keeps their mating calls audible, researchers found it carries a hidden cost: higher-pitched notes attenuate faster through dense buildings, shrinking the territory a single male can effectively defend.",
    ),
    (
        "diag_sp_form_b.mp3",
        "en-GB-SoniaNeural",
        "Tell me about a time when an unexpected technical or logistical problem stalled your group. How did you diagnose the root cause and resolve it?",
    ),
    (
        "diag_lc_form_c.mp3",
        "en-US-AndrewMultilingualNeural",
        "Cognitive psychologists comparing print and screen reading noticed a subtle pattern. "
        "When participants read short factual news items, accuracy on screens matched paper almost identically. "
        "Yet on lengthy, multi-argument texts over a thousand words, screen readers systematically overestimated their own comprehension—a bias called the screen inferiority effect—largely because scrolling disrupts spatial landmarks like remembering whether a key claim sat at the top-left of a page.",
    ),
    (
        "diag_sp_form_c.mp3",
        "en-US-AvaMultilingualNeural",
        "Recall a time when you disagreed with a teammate or supervisor about the best approach to an assignment. How did you handle the disagreement?",
    ),
    (
        "diag_lc_form_d.mp3",
        "en-GB-RyanNeural",
        "Visitors to the ancient Greek theater of Epidaurus are often amazed that a whisper on stage is audible from the top row sixty meters away. "
        "Tour guides frequently credit prevailing wind currents or theater masks. "
        "Actually, acoustic measurements revealed the secret lies in the corrugated limestone seating rows: their spacing acts as an acoustic filter that suppresses low-frequency background murmur—wind rustle and crowd chatter—while preserving higher-frequency speech harmonics.",
    ),
    (
        "diag_sp_form_d.mp3",
        "en-GB-SoniaNeural",
        "Describe a skill or subject outside your primary major or job that proved unexpectedly valuable to you. Give a concrete situation where you used it.",
    ),
    (
        "diag_lc_form_e.mp3",
        "en-US-AndrewMultilingualNeural",
        "How can astronomers tell what gases wrap around a planet orbiting a star hundreds of light-years away? "
        "During a transit—when the planet crosses directly in front of its host star—a tiny fraction of starlight filters through the planet's upper atmosphere. "
        "Because each molecule like water vapor or methane absorbs very specific wavelengths, those missing dark lines in the star's spectrum act like a chemical barcode, though thick high-altitude cloud decks can sometimes flatten the signal and hide lower gases.",
    ),
    (
        "diag_sp_form_e.mp3",
        "en-US-AvaMultilingualNeural",
        "Describe a situation where you had to make an important decision with incomplete information under a tight deadline. What guided your choice?",
    ),
]


async def main():
    for filename, voice, text in TRACKS:
        dest = OUT_DIR / filename
        if dest.exists() and dest.stat().st_size > 1024:
            print(f"[SKIP] {dest.name} ({dest.stat().st_size // 1024} KB)")
            continue
        for attempt in range(1, 4):
            try:
                comm = edge_tts.Communicate(text, voice)
                await comm.save(str(dest))
                print(f"[OK] {dest.name} ({dest.stat().st_size // 1024} KB) via {voice}")
                break
            except Exception as exc:
                print(f"[RETRY {attempt}/3] {filename}: {exc}")
                await asyncio.sleep(1.2 * attempt)
        await asyncio.sleep(0.6)


if __name__ == "__main__":
    asyncio.run(main())
