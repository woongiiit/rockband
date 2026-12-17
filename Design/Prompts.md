# 락밴드 키우기 이미지 제작 기록

내장 이미지 생성 도구로 만든 원본 5장이다. 기존 이미지나 외부 게임의 캐릭터를 참조하지 않았다. Source의 시트를 ImportArt.ps1이 게임에 쓰는 개별 PNG로 분리한다. 프롬프트에 기재된 해상도와 실제 출력 크기는 다를 수 있다. 연주자와 아이콘 시트에는 알파 채널이 있다.

## 멤버와 앰프 (band.png)

```text
Use case: stylized-concept
Create a professional transparent sprite atlas for a charming Korean indie rock band mobile game. One landscape canvas 1536 x 1024. EXACTLY THREE COLUMNS x TWO ROWS, six separate assets. Each square cell is exactly the same size. Align each subject centered within its own cell with a generous 10% fully transparent empty margin all around it. Invisible grid. Never cross a cell boundary, no overlap. All feet rest at same height in each row.
Art: stylish, expressive hand-crafted 32-bit PIXEL ART, crisp square pixel clusters, chunky near-black ink outlines, very intentional strong silhouettes, sparkling highlights, cel-shaded color ramps, limited saturated palette. Detailed adorable chibi proportions, TWO AND A HALF heads tall, oversized heads, expressive determined eyes, small bodies. Front view, fully visible from head to boots. These are distinct original young adult rock musicians, each performing passionately. Coherent punk fashion with black, ivory, cherry, turquoise, violet and golden yellow. Warm top light, pink and periwinkle rim-light. True alpha transparent background. Each cell contains only a single complete object or character with their instrument. 
Top left: the hero electric guitarist with wild spiky jet black hair, vermilion red streak, red headband with trailing ends, black biker jacket and yellow tee, black boots. Confident wide power stance, playing a striking scarlet red and ivory solid body electric guitar, guitar neck angled UP to right.
Top middle: a cool female bass player, teal bob haircut and black beanie, cream oversized hoodie and ripped dark jeans, playing a seafoam electric bass with long neck angled UP to left.
Top right: smiling freckled drummer with messy ginger hair, black sleeveless shirt, two drumsticks in air, seated behind a complete compact golden-yellow full drum kit with two cymbals and kick, dark blank kick drum front. Include entire drum kit.
Bottom left: powerful female vocalist, long bright hot pink high ponytail, black punk boots, black shorts, purple jacket, singing loudly into ONE hand-held microphone, raised fist.
Bottom middle: male keyboard player in lavender hair, round black sunglasses, white jacket, playing a bright blue horizontal synthesizer keyboard on a black X stand in front of him.
Bottom right: a single isolated vintage black guitar amplifier stack with cream trim, tiny warm gold knobs, coiled cable and small red power light.
No letters, no logos, no bordering frames or separators, no titles, no music notes, no ground or cast shadows, no background, no checkerboard. All 6 must fit.
```

## 합주실 (room.png)

```text
Use case: stylized-concept
Create polished background art for a Korean mobile game about a rookie rock band growing into superstars. Authentic gorgeous 32-bit pixel art, hand-placed square pixel clusters, precise silhouettes, beautiful warm/cool palette, reminiscent of a high budget Japanese arcade rhythm game. Deep inky plum and midnight blue shadows, vibrant coral pink, buttery amber, pops of turquoise, warm glowing highlights. Layered depth, cohesive, detailed yet very readable at phone size. No typography, letters, logos, UI, watermark, borders. This is a background layer: NO performers, people on stage, no musical instruments, no microphone stands, no chairs. Straight-on audience view, camera just slightly looking down at the empty floor, no fisheye. Stage deck begins at 60% image height and extends toward viewer, open empty floor for player sprites. Place strong visual accents at the outer edges and near top. Central space of the stage should be clean, in mid-value shadow, with just lighting and floor texture, so future performers will read.
One square, edge-to-edge scene. Intimate and lived-in basement band practice studio at dusk. Hero detail: a large slanted saffron-yellow illuminated neon lightning bolt outlined in orange mounted high in the center of a dark purple brick wall with a glowing pink halo. Two industrial pendant lamps, fairy lights strung over thrifted graphic rock posters (abstract pictures only, absolutely NO writing), sunlit slatted basement window, exposed ceiling pipes, some black acoustic foam, a dusty little cactus on a high shelf, rolled rug, warm string lights, a wooden crate of vinyl at far right. Big shadowy stacked guitar amps either side with small amber indicator lights. Warm worn dark wood floorboards, cable snaking around the very edges and rectangular deep red vintage rug in the middle. Welcoming, atmospheric, vivid, cool, somewhere you'd love to hang out. Avoid symmetrical perfection. No people, no empty foreground crowd.
```

## 공연장 1~4 (venues.png)

```text
Use case: stylized-concept
Create polished background art for a Korean mobile game about a rookie rock band growing into superstars. Authentic gorgeous 32-bit pixel art, hand-placed square pixel clusters, precise silhouettes, beautiful warm/cool palette, reminiscent of a high budget Japanese arcade rhythm game. Deep inky plum and midnight blue shadows, vibrant coral pink, buttery amber, pops of turquoise, warm glowing highlights. Layered depth, cohesive, detailed yet very readable at phone size. No typography, letters, logos, UI, watermark, borders. This is a background layer: NO performers, people on stage, no musical instruments, no microphone stands, no chairs. Straight-on audience view, camera just slightly looking down at the empty floor, no fisheye. Stage deck begins at 60% image height and extends toward viewer, open empty floor for player sprites. Place strong visual accents at the outer edges and near top. Central space of the stage should be clean, in mid-value shadow, with just lighting and floor texture, so future performers will read.
A square texture atlas of FOUR separate square game background tiles on a 2 by 2 grid, same size quadrants, perfectly split at x=50% and y=50%. No dividers, no gaps or margins. Each scene fills its quadrant edge to edge. Each scene is viewed from the front and has an empty stage suited for character sprites, with ONLY the bottom 10% of the frame occupied by dark heads of the audience facing away.
TOP LEFT: street busking in a charming Seoul shopping alley in warm peach sunset, sparse tiny audience. An empty tiled plaza with convenience stores, painted awnings, warm bulbs, overhead wires, distant pink sky, a cafe sign shaped like a cup. No stage lights here, feels modest.
TOP RIGHT: small underground rock club. Low ceiling in dark maroon, silhouetted hanging lamps, black speakers stacked left and right, electric hot pink neon zigzag waveform on the back brick wall, a few cheering raised hands in foreground.
BOTTOM LEFT: grand concert hall, ornate red velvet proscenium curtains, carved gilded columns, royal blue backdrop, warm golden beams of spotlights on the empty polished wooden stage, more audience hands.
BOTTOM RIGHT: outdoor evening rock festival stage, open air, purple mountain silhouettes under a glowing sunset with distant ferris wheel and flags, festival light trusses, turquoise and fuchsia stage lighting, massive jumping crowd in foreground.
Make the four scenes very distinct, consistent perspective, focus on the beautiful empty stages, no performers.
```

## 스타디움 (stadium.png)

```text
Use case: stylized-concept
Create polished background art for a Korean mobile game about a rookie rock band growing into superstars. Authentic gorgeous 32-bit pixel art, hand-placed square pixel clusters, precise silhouettes, beautiful warm/cool palette, reminiscent of a high budget Japanese arcade rhythm game. Deep inky plum and midnight blue shadows, vibrant coral pink, buttery amber, pops of turquoise, warm glowing highlights. Layered depth, cohesive, detailed yet very readable at phone size. No typography, letters, logos, UI, watermark, borders. This is a background layer: NO performers, people on stage, no musical instruments, no microphone stands, no chairs. Straight-on audience view, camera just slightly looking down at the empty floor, no fisheye. Stage deck begins at 60% image height and extends toward viewer, open empty floor for player sprites. Place strong visual accents at the outer edges and near top. Central space of the stage should be clean, in mid-value shadow, with just lighting and floor texture, so future performers will read.
One square edge-to-edge scene. The FINAL level. An awe-inspiring massive open-roof stadium rock concert at night packed to the rafters. A special thrust stage in the middle with audience also BEHIND the stage. Sky sparkling with pink, glittering warm gold and teal fireworks over the curved rows of a vast arena with thousands of lights. A colossal golden lightning bolt on a backdrop at the far side. Large blue structural stage trusses at left and right, dramatic rows of blinding spotlights, cinematic magenta and cyan beams, a scattering of tiny bits of golden confetti in the air. Keep the empty shiny dark stage floor visible across the lower 40% of frame. Only the bottom 10% is silhouetted cheering audience with hands and glow sticks. Exhilarating grand finale. NO performers.
```

## 악기와 인터페이스 (gear.png)

```text
Use case: stylized-concept
A square transparent game inventory icon atlas of EXACTLY NINE different individual objects. A precise 3 columns by 3 rows invisible grid, all nine tiles exactly equal squares, one center-aligned object in each cell of the grid, generous empty transparent padding of 12% on each side in each cell. Icons completely separate from each other.
Polished premium pixel art for a cute Korean indie rock band game. Consistent, extra bold near-black pixel stepped outlines, precise, chunky deliberate blocky square pixels. Rich, limited pastel saturated palette, ink purple shadows, glinting creamy highlights, bright color contrast, charming and iconic at small size. Each is a three-quarter view of the item, centered, filling about 76% width and height of its own square.
Top left: A single bright scarlet red and ivory electric guitar, diagonally upwards right, thick neck, cute stubby proportions, no strap.
Top center: turquoise overdrive effects stompbox guitar pedal, three gold knobs, chrome footswitch.
Top right: silver mesh and dark purple rock vocal handheld microphone with neon pink band, diagonally upward right, no cable.
Middle left: single golden currency coin, mostly frontal, thick rim with shiny yellow star embossed in center.
Middle center: single glossy vivid pink pixel heart with a sparkle.
Middle right: single gold-orange concert ticket stub with red star stamped on it.
Bottom left: dark brown wooden clipboard with white paper, three short horizontal bars and a bright green checkmark.
Bottom middle: golden yellow guitar pick with a bold black lightning bolt insignia inside.
Bottom right: pair of purple and pink over-ear studio headphones.
No text, no lettering, no words, no numbers, no UI frames or panels, no labels, no tile outlines or separators, no shadows on ground, no background of any kind. Real alpha PNG.
```
