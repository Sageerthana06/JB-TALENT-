# Job Bank visuals

The built-in imagegen tool generated the campaign images below. Job details come from [the sample records](src/data/jobs.js) or the recruitment API, depending on the configured mode.

## JB GROUP building

The homepage uses [jb-group-evening.webp](src/assets/jb-group-evening.webp) and its smaller version [jb-group-evening-small.webp](src/assets/jb-group-evening-small.webp). These are two WebP exports of an AI reconstruction based on the supplied homepage screenshot. The image is illustrative. A verified headquarters photograph can replace both files using the same 3:2 aspect ratio. The header displays the project's existing [JB TALENT seal](src/assets/jb-talent-logo.jpg).

The image edit used the supplied screenshot with the following prompt.

```text
Edit the provided JB TALENT website screenshot. Extract and reconstruct ONLY the photographic building scene on the right of the hero, as a clean edge-to-edge 3:2 landscape photograph. No website at all in the result. Use the uploaded reference as the edit target. Crop into the photo in the original from around x=34%, y=9% to x=100%, y=52% and fill in occluded areas naturally. Preserve as closely as possible the perspective, the red and cobalt blue illuminated "JB" monogram with white "GROUP" mounted high on the upper right facade, the black and gold contemporary low-rise commercial building in Trincomalee, the white SUV facing right in the foreground, the motorcycles on the far right and the spectacular rich dark indigo blue-hour clouds with a little vivid coral sunset on the left. The business sign should read just "JB GROUP" very large, perfectly legible once and on a single line, beginning at 53% across the picture and ending a few percent before the far right edge. Preserve the upward diagonal roof line outlined by a continuous golden lighting strip rising to the right, the stepped roof, warm light from luxury glass ground floor and cool blue cinematic reflections on the street. Remove unrelated shop names, all tenant text, address signage and other advertising. Keep just JB GROUP on the architecture and an understated circular white sign with the number "71" in red by the entrance, as in the reference. No other text in this photograph.
Composition must stay like the building crop: the building fills the right 80% of the photo, with its roof reaching near the top right and receding back to halfway up the far left, and the JB GROUP sign on the right half around 35% down vertically. Left 20% is deep dusk sky, clouds, dramatic lights on the horizon and a distant telecom tower as shown. The white SUV is a modest element near the bottom center of the image, rear 3/4 view. Leave a little road along the bottom edge. Ultra realistic professional architectural advertising photography, crisp details, vivid balanced exposure and rich navy shadows. No people. Absolutely NO screenshot elements: remove navigation, widgets, buttons, search bar, decorative star ratings, headings, badges, caption and text overlays, borders, footer and branding panel. Pure single immersive building photo only.
```

## Previous homepage portrait

The WebP file is [src/assets/career-city.webp](src/assets/career-city.webp). The generation prompt was

```text
Use case: photorealistic-natural
Asset type: full bleed 3:2 landscape recruitment campaign photograph for the right half of a hero banner.
Create a very high quality real commercial photograph. A confident, handsome Sri Lankan young adult male professional, about 29, with thick, neatly styled swept dark hair and a smart short trimmed beard, wearing a tailored very dark navy suit, crisp white shirt, deep navy tie. He stands tall, relaxed, holding a slim black leather document portfolio tucked against his lower torso with his left hand, flashing a natural, joyful smile, looking up and towards the RIGHT edge of the photo, not into the camera. Photographed from a slightly low angle, aspirational, bright, clear sunny morning. His skin is warmly lit, real texture, soft sunlight from the left illuminating his face, hair rim lit. Sharp focus subject.
Composition is important: WAIST-UP portrait in a horizontal landscape photograph. Centre him in the frame with his head at 50% width. Leave about 6 percent headroom only, show his whole hairstyle and both shoulders, his belt level just at the bottom edge. 
Backdrop: outside in the modern city financial district, striking blue-tinted tall reflective glass office towers towering on left and right, luminous pale blue sky through the center, appealing receding street perspective with natural, moderately shallow depth of field. Rich clear cobalt blue and sky blue palette behind him, brighter halo of light behind his head. Bright high-end advertising photography, shot on a professional full frame camera, believable realistic anatomy. No one else, no text of any kind, no logos, no UI, no graphics, no borders, no lens flares.
```

## Skyline

The WebP file is [src/assets/colombo.webp](src/assets/colombo.webp). The generation prompt was

```text
Use case: photorealistic-natural
Asset type: atmospheric background for a Sri Lanka and UK recruitment site's navy hero and panoramic CTA.
A cinematic panoramic landscape photo of the skyline of Colombo Sri Lanka seen across Beira Lake at early blue hour, the distinctive slender Lotus Tower and a handsome cluster of contemporary glass skyscrapers visible towards the RIGHT THIRD. Shot from a distance across the water, spacious realistic city view, modern urban architecture. Warm pinpricks of window lights, distant hazy light. Interesting depth. Cooler blue, rich cobalt sky gradient from deep navy to a lighter horizon. No sunset colors except lights and a faint warm glow on the horizon. Bottom 15 percent shows reflections across water. Wide horizontal composition, moody, sophisticated editorial photo, suitable for overlaying with white text in CSS later. Left half less busy. No text, no graphics, no people, no watermark, no boats.
```

## Other assets

[workplace.webp](src/assets/workplace.webp) is an optimised copy of the existing global-workplace.jpg. The public Job Bank mark in [JobBankLogo.jsx](src/components/JobBankLogo.jsx) follows the supplied design reference. The original JB TALENT seal is also used in the administrator interface. [job-search.svg](src/assets/job-search.svg) illustrates the vacancy empty state.
