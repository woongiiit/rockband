# Concept A ("힘 뺀 1인개발 짠내 일상툰") 이미지 생성 프롬프트 6종

> **사용법**
> 1. 이미지 생성이 가능한 모델(ChatGPT, Gemini, Ideogram 등)에 **[ConceptA-Ref.jpg](ConceptA-Ref.jpg)**를 스타일 레퍼런스로 첨부할 수 있다면 함께 첨부하세요.
> 2. 아래 **6개 프롬프트**를 하나씩 입력해 이미지를 생성합니다.
> 3. 생성된 파일 6개를 채팅에 올려주시거나 `games/RockBand/Design/Source/`에 저장해 주시면, 제가 바로 크로마키 분리·적용·`v0.4.0` OTA 패치 배포까지 처리합니다!

---

## 1. 텅 빈 원룸 배경 (`oneroom`, 비율 1:1)
```text
Create a 1:1 square 2D background illustration for a humorous, lo-fi Korean 1-person indie mobile game.
Art style: relaxed, effortless Korean daily-life comedy webtoon / solo indie-dev doodle style. Thin-to-medium slightly wobbly black ink outlines, simple flat matte fill colors, almost NO shading or glossy lighting, intentionally understated and charmingly humble (NOT anime, NOT 3D, NOT high-budget game art).
Scene: A broke Korean college student's painfully empty tiny studio room (자취 원룸). Straight-on view looking slightly down at a wide empty beige linoleum/wood floor occupying the lower 45% of the frame (completely open empty center floor for character sprites).
Details: pale dull cream-beige wallpaper with a tiny crack near the baseboard, a plain wall outlet, a small simple window on the upper right showing flat pale blue sky, a rolled-up plain grey blanket tied with string on the far left, a single cardboard box with a red-and-white cup noodle and wooden chopsticks on the far right. NO people, NO guitars, NO amps, NO neon lights, NO posters, NO text or letters anywhere.
```

## 2. 계란판 지하 합주실 배경 (`room`, 비율 1:1)
```text
Create a 1:1 square 2D background illustration for a humorous, lo-fi Korean 1-person indie mobile game.
Art style: exact same relaxed, effortless Korean daily-life comedy webtoon / solo indie-dev doodle style. Thin-to-medium slightly wobbly black ink outlines, simple flat matte fill colors, almost NO shading or glossy lighting (NOT anime, NOT 3D, NOT high-budget game art).
Scene: A scrappy, cheap DIY basement band practice room rented by broke college students. Straight-on view looking slightly down at an empty worn light-brown wooden floor with a simple flat faded rug occupying the lower 45% of the frame (completely open center floor for character sprites).
Details: dull grey concrete wall with a few cardboard egg cartons taped up as makeshift soundproofing, a crooked hand-drawn yellow lightning bolt on plain white paper taped to the center wall with masking tape, a cheap standing fan on the far left, a power strip and a couple of cardboard boxes on the far right, a single plain hanging light bulb at the top. NO people, NO instruments, NO amps, NO text or letters anywhere.
```

## 3. 공연장 4종 아틀라스 (`venues`, 비율 1:1, 2x2 격자)
```text
Create a 1:1 square 2x2 grid texture atlas of FOUR separate square 2D background scenes for a humorous, lo-fi Korean 1-person indie mobile game.
Layout: EXACT 2 columns by 2 rows, cleanly split at x=50% and y=50%, edge-to-edge scenes with NO borders, NO dividers, NO gaps. Each scene has an empty stage floor across the lower 40% for character sprites, and only the bottom 10% shows simple flat dark silhouettes of audience heads.
Art style: exact same relaxed, effortless Korean daily-life comedy webtoon / solo indie-dev doodle style. Thin-to-medium slightly wobbly black ink outlines, simple flat matte colors, minimal shading. NO performers, NO instruments, NO text or letters anywhere.
- TOP LEFT (Street Busking): Humble Korean college alley at sunset in front of a simple convenience store awning and brick wall, plain sidewalk, 3 tiny dark audience head silhouettes at the bottom.
- TOP RIGHT (Underground Club): Small cramped underground rock club, dark purple-grey brick wall with a simple crooked pink zigzag neon line, two small flat black speakers at far left and right, a few raised silhouette hands at the bottom.
- BOTTOM LEFT (Concert Hall): Humble local civic concert hall, simple flat red curtains on left and right, wooden stage floor, two simple flat pale-yellow spotlight triangles from above, medium audience silhouettes at bottom.
- BOTTOM RIGHT (Rock Festival): Outdoor evening rock festival stage, simple metal truss frame with colorful flat spotlights, purple hills under peach sunset, simple bunting flags, cheering silhouette crowd at bottom.
```

## 4. 월드 락 페스티벌 배경 (`stadium`, 비율 1:1)
```text
Create a 1:1 square 2D background illustration for the grand finale of a humorous, lo-fi Korean 1-person indie mobile game.
Art style: exact same relaxed, effortless Korean daily-life comedy webtoon / solo indie-dev doodle style — thin-to-medium slightly wobbly black ink outlines, simple flat matte colors, minimal shading (NOT glossy 3D, NOT photorealistic, NOT AAA). Keep the exact same effortless doodle charm, just on an absurdly huge festival scale!
Scene: THE WORLD ROCK FESTIVAL — a massive outdoor rock festival stage at night. Wide empty dark stage floor across the lower 40% for character sprites, and the bottom 12% packed with tiny flat cheering doodle crowd silhouettes waving simple colorful glowsticks.
Details: huge simple hand-drawn metal stage trusses on left and right, a giant flat yellow lightning bolt emblem in the center night sky, simple flat translucent pink, cyan, and yellow spotlight beams, simple hand-drawn doodle fireworks and colorful confetti in the night sky. NO performers, NO instruments, NO text or letters anywhere.
```

## 5. 밴드 멤버 6인조 스프라이트 (`band`, 비율 3:2 가로형, 3x2 격자)
> 라인업: **나(메인기타·남) → 수민(베이스·여) → 유진(드럼·여) → 봄(보컬·여) → 서현(세컨기타·여) → 태원(건반·남)**

```text
Create a 3:2 landscape 2D sprite sheet with EXACTLY 3 COLUMNS by 2 ROWS (6 separate band characters) on a 100% FLAT UNIFORM SOLID NEON LIME GREEN (#00FF00) background for chroma-keying.
Layout: invisible 3x2 grid, each character centered in their own cell with generous empty #00FF00 green margin around them, NO borders, NO grid lines, NO ground shadows, NO text, NO green color anywhere on the characters, clothes, or instruments!
Art style: relaxed, effortless Korean daily-life comedy webtoon / solo indie-dev doodle style (matching the reference image). Thin-to-medium slightly wobbly black ink outlines, simple flat matte fill colors, almost NO shading. Proportions: 3.5-to-4-heads-tall slim slightly slouched college student proportions (NOT 2-head chibi!), relatable deadpan or subtly funny expressions, front view full body head to feet.
- TOP LEFT (Male Main Guitarist "Na"): messy black hair, deadpan exhausted face with dark eye circles, faded grey hoodie, loose grey sweatpants, mismatched socks/slippers, holding a beat-up red-and-cream electric guitar.
- TOP MIDDLE (Female Bassist "Sumin"): dark navy bob haircut with a black beanie, half-lidded unimpressed deadpan stare, oversized cream sweatshirt and dark pants, playing a light sky-blue electric bass guitar.
- TOP RIGHT (Female Drummer "Yujin"): messy brown hair with a red headband, overly excited wide goofy grin, black tee, holding two wooden drumsticks up while seated behind a simple minimal yellow doodle drum kit.
- BOTTOM LEFT (Female Vocalist "Bom"): warm coral-pink ponytail, eyes squeezed shut singing passionately with mouth wide open, purple casual jacket and dark skirt/shorts, holding a silver microphone.
- BOTTOM MIDDLE (Female Second Guitarist "Seohyun"): long straight dark hair, cool calm slight smirk, oversized red-and-black plaid shirt over a white tee and jeans, playing a vintage cream/sunburst electric guitar.
- BOTTOM RIGHT (Male Keyboardist "Taewon"): messy ash-lavender hair, round dark sunglasses, smug deadpan expression, white casual jacket and dark pants, playing a bright blue portable keyboard on a black X-stand.
Remember: 100% flat solid #00FF00 green background everywhere outside the 6 characters, NO shadows, NO green on characters or instruments!
```

## 6-A. 6세션 대표 장비 & 핵심 UI 아이콘 9종 (`gear`, 비율 1:1, 3x3 격자)
```text
Create a 1:1 square 2D icon sprite sheet with EXACTLY 3 COLUMNS by 3 ROWS (9 separate icons) on a 100% FLAT UNIFORM SOLID NEON LIME GREEN (#00FF00) background for chroma-keying.
Layout: invisible 3x3 grid, each icon centered in its own cell with generous empty #00FF00 green padding, NO borders, NO grid lines, NO shadows, NO text, NO green color anywhere on the icons!
Art style: exact same relaxed, effortless Korean daily-life comedy webtoon / solo indie-dev doodle icons. Thin-to-medium slightly wobbly black ink outlines, simple flat matte colors, minimal shading, clean readable silhouettes.
- TOP LEFT (Main Guitar): a beat-up red-and-cream electric guitar angled diagonally.
- TOP CENTER (Bass Guitar): a long-neck sky-blue 4-string electric bass guitar angled diagonally.
- TOP RIGHT (Drums): a simple yellow snare drum with two crossed wooden drumsticks on top.
- MIDDLE LEFT (Vocal Mic): a silver handheld vocal microphone with a pink band around the handle.
- MIDDLE CENTER (Second Guitar): a vintage cream-and-sunburst electric guitar angled diagonally.
- MIDDLE RIGHT (Keyboard): a compact bright blue portable synthesizer keyboard with white and black keys.
- BOTTOM LEFT (Gold Coin): a simple flat golden coin with a hand-drawn star in the middle.
- BOTTOM CENTER (Fan Heart): a simple hand-drawn vivid pink heart.
- BOTTOM RIGHT (Concert Ticket): an orange-yellow concert ticket stub with a red star.
Remember: 100% flat solid #00FF00 green background everywhere outside the 9 icons, NO shadows, NO green on icons!
```

## 6-B. 보조 소품 & UI 아이콘 4종 (`extras`, 비율 1:1, 2x2 격자 — 선택)
```text
Create a 1:1 square 2D icon sprite sheet with EXACTLY 2 COLUMNS by 2 ROWS (4 separate icons) on a 100% FLAT UNIFORM SOLID NEON LIME GREEN (#00FF00) background for chroma-keying.
Layout: invisible 2x2 grid, each icon centered in its own cell with generous empty #00FF00 green padding, NO borders, NO grid lines, NO shadows, NO text, NO green color anywhere on the icons!
Art style: exact same relaxed, effortless Korean daily-life comedy webtoon / solo indie-dev doodle icons. Thin-to-medium slightly wobbly black ink outlines, simple flat matte colors, minimal shading.
- TOP LEFT (Guitar Amp): a boxy matte-black guitar amplifier with tiny yellow knobs and a coiled black cable.
- TOP RIGHT (Effects Pedal): a chunky sky-blue guitar overdrive effects pedal with 3 yellow knobs and a silver footswitch.
- BOTTOM LEFT (Mission Clipboard): a brown wooden clipboard with white paper, doodle checklist lines, and a red star (no readable text).
- BOTTOM RIGHT (Guitar Pick): a bright yellow triangular guitar pick with a simple black lightning doodle.
Remember: 100% flat solid #00FF00 green background everywhere outside the 4 icons, NO shadows, NO green on icons!
```

## 7. 밴드 멤버 6인조 2번째 프레임(업/액션 포즈) 스프라이트 (`band_pose2`, 비율 3:2 가로형, 3x2 격자)
> **기존 `conceptA-band.jpg`를 레퍼런스로 첨부**하고 아래 프롬프트를 입력해 주세요! 터치할 때마다 1프레임 ↔ 2프레임이 번갈아 전환됩니다.

```text
Create a 3:2 landscape 2D sprite sheet with EXACTLY 3 COLUMNS by 2 ROWS (6 separate band characters) on a 100% FLAT UNIFORM SOLID NEON LIME GREEN (#00FF00) background for chroma-keying.
CRITICAL: Keep the EXACT SAME 6 characters, faces, clothes, colors, instruments, art style, and standing foot positions as the attached reference sprite sheet, EXCEPT change ONLY their strumming/playing pose to Frame 2 (alternating motion pose) so Frame 1 and Frame 2 animate smoothly when toggled on each tap!
NO borders, NO grid lines, NO ground shadows, NO text, NO green on characters or instruments!
- TOP LEFT (Male Main Guitarist "Na" — Frame 2): exact same guy & red guitar, EXCEPT his right strumming arm is raised UP high mid-upstroke and his guitar neck tilts slightly higher, slightly more intense tired expression.
- TOP MIDDLE (Female Bassist "Sumin" — Frame 2): exact same girl & sky-blue bass, EXCEPT her right plucking hand is lifted UP off the strings and knees slightly bent in a subtle groove bounce.
- TOP RIGHT (Female Drummer "Yujin" — Frame 2): exact same girl & yellow drum kit, EXCEPT both drumsticks are slammed DOWN onto the snare and cymbal with small hand-drawn impact lines.
- BOTTOM LEFT (Female Vocalist "Bom" — Frame 2): exact same girl & mic stand, EXCEPT she is leaning forward passionately with one hand raised high in the air singing a high note.
- BOTTOM MIDDLE (Female Second Guitarist "Seohyun" — Frame 2): exact same girl & sunburst guitar, EXCEPT her right strumming arm is swung UP high in a cool energetic power-chord upstroke.
- BOTTOM RIGHT (Male Keyboardist "Taewon" — Frame 2): exact same guy & blue keyboard, EXCEPT his right hand is raised slightly above the keys mid-riff and his head tilts slightly to the beat.
Remember: 100% flat solid #00FF00 green background everywhere outside the 6 characters, NO shadows, NO green on subjects!
```
