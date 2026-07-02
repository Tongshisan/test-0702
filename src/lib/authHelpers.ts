// ── Shared auth utilities ─────────────────────────────────────────────────────
// Single source of truth for email typo detection used across login page,
// signup page, and LoginModal.

const COMMON_DOMAINS: Record<string, string> = {
  "gmial.com": "gmail.com", "gmai.com": "gmail.com", "gmil.com": "gmail.com",
  "gmaill.com": "gmail.com", "gmail.co": "gmail.com", "gmail.cm": "gmail.com",
  "gnail.com": "gmail.com", "gamil.com": "gmail.com", "gmal.com": "gmail.com",
  "yahooo.com": "yahoo.com", "yaho.com": "yahoo.com", "yahoo.co": "yahoo.com",
  "yhoo.com": "yahoo.com", "yhaoo.com": "yahoo.com",
  "hotmial.com": "hotmail.com", "hotmal.com": "hotmail.com", "hotmai.com": "hotmail.com",
  "hotmall.com": "hotmail.com", "hotmaill.com": "hotmail.com",
  "outlok.com": "outlook.com", "outllok.com": "outlook.com", "outook.com": "outlook.com",
  "outlookk.com": "outlook.com", "outlook.co": "outlook.com",
  "iclod.com": "icloud.com", "iclould.com": "icloud.com", "icoud.com": "icloud.com",
};

export function getEmailSuggestion(email: string): string | null {
  const parts = email.split("@");
  if (parts.length !== 2) return null;
  const domain = parts[1].toLowerCase();
  const fix = COMMON_DOMAINS[domain];
  if (!fix) return null;
  return `${parts[0]}@${fix}`;
}

// ── Palette-aware hero image URLs for auth pages ──────────────────────────────
//
// Two-key lookup: `${paletteId}--${setupType}` first, then `paletteId` fallback,
// then "default". This means a boat person in WA gets a boat image, a van person
// in WA gets a van image, and anyone without a setup type gets the palette image.
//
// High-traffic combos covered:
//   western-australia: boat, van, ute, caravan, cabin
//   queensland-tropical: boat, van, ute, caravan
//   coastal-nsw: boat, van, cabin
//   outback: ute, van, caravan
//   temperate-south: boat, cabin, van
//   nordic: boat, cabin, van
//   mediterranean: boat, van
//   aotearoa: boat, van
//   coastal (global): boat, van
//
// All other combos fall back to the palette-level image.

const PALETTE_AUTH_IMAGES: Record<string, string> = {

  // ── Western Australia ──────────────────────────────────────────────────────
  "western-australia": "https://readdy.ai/api/search-image?query=Western%20Australia%20remote%20wilderness%2C%20ancient%20red%20rock%20formations%20and%20eucalyptus%20trees%2C%20a%204WD%20expedition%20vehicle%20with%20solar%20setup%20parked%20at%20sunset%2C%20vast%20open%20sky%2C%20photorealistic%2C%20warm%20golden%20light%2C%20cinematic%20wide%20angle&width=900&height=1080&seq=auth-wa-01&orientation=portrait",
  "western-australia--boat": "https://readdy.ai/api/search-image?query=sailing%20yacht%20anchored%20in%20crystal%20clear%20turquoise%20water%20at%20Ningaloo%20Reef%20Western%20Australia%2C%20red%20coastal%20cliffs%20visible%2C%20Indian%20Ocean%20deep%20blue%2C%20solar%20panels%20on%20stern%20arch%2C%20warm%20afternoon%20light%2C%20photorealistic%2C%20cinematic%20portrait%2C%20stunning%20WA%20coastal%20scenery&width=900&height=1080&seq=auth-wa-boat-01&orientation=portrait",
  "western-australia--campervan": "https://readdy.ai/api/search-image?query=converted%20campervan%20parked%20in%20a%20dramatic%20Kimberley%20gorge%20Western%20Australia%2C%20ancient%20red%20sandstone%20walls%20towering%20above%2C%20solar%20panels%20on%20van%20roof%2C%20clear%20blue%20sky%2C%20photorealistic%2C%20cinematic%20portrait%2C%20warm%20WA%20light&width=900&height=1080&seq=auth-wa-van-01&orientation=portrait",
  "western-australia--ute": "https://readdy.ai/api/search-image?query=rugged%20dual-cab%20ute%20with%20solar%20canopy%20on%20a%20remote%20Pilbara%20track%20Western%20Australia%2C%20ancient%20red%20iron%20ore%20landscape%2C%20dramatic%20red%20rock%20formations%2C%20vast%20blue%20sky%2C%20photorealistic%2C%20cinematic%20portrait%2C%20warm%20golden%20light&width=900&height=1080&seq=auth-wa-ute-01&orientation=portrait",
  "western-australia--caravan": "https://readdy.ai/api/search-image?query=caravan%20parked%20on%20a%20remote%20Western%20Australian%20coastal%20track%2C%20Indian%20Ocean%20visible%2C%20red%20coastal%20cliffs%2C%20solar%20panel%20on%20roof%2C%20warm%20afternoon%20light%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-wa-caravan-01&orientation=portrait",
  "western-australia--cabin": "https://readdy.ai/api/search-image?query=off-grid%20homestead%20on%20a%20remote%20Western%20Australian%20station%2C%20vast%20red%20earth%20landscape%2C%20large%20solar%20panel%20array%2C%20wildflowers%20in%20foreground%2C%20dramatic%20wide%20sky%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-wa-cabin-01&orientation=portrait",

  // ── Queensland Tropical ────────────────────────────────────────────────────
  "queensland-tropical": "https://readdy.ai/api/search-image?query=lush%20tropical%20rainforest%20canopy%20with%20dappled%20golden%20sunlight%20filtering%20through%20dense%20green%20leaves%2C%20Queensland%20Australia%2C%20a%20campervan%20parked%20on%20a%20red%20dirt%20track%20surrounded%20by%20tropical%20vegetation%2C%20warm%20humid%20atmosphere%2C%20photorealistic%2C%20rich%20greens%20and%20earthy%20reds%2C%20cinematic%20wide%20angle&width=900&height=1080&seq=auth-qld-01&orientation=portrait",
  "queensland-tropical--boat": "https://readdy.ai/api/search-image?query=sailing%20catamaran%20anchored%20in%20vivid%20turquoise%20Coral%20Sea%20water%20near%20the%20Whitsunday%20Islands%20Queensland%2C%20tropical%20islands%20in%20background%2C%20solar%20panels%20on%20cabin%20roof%2C%20bright%20tropical%20sky%2C%20photorealistic%2C%20cinematic%20portrait%2C%20stunning%20Queensland%20sailing&width=900&height=1080&seq=auth-qld-boat-01&orientation=portrait",
  "queensland-tropical--campervan": "https://readdy.ai/api/search-image?query=converted%20campervan%20parked%20on%20a%20headland%20overlooking%20the%20Whitsunday%20Islands%20Queensland%20Australia%2C%20vivid%20turquoise%20Coral%20Sea%2C%20tropical%20vegetation%2C%20solar%20panels%20on%20van%20roof%2C%20bright%20sunny%20day%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-qld-van-01&orientation=portrait",
  "queensland-tropical--ute": "https://readdy.ai/api/search-image?query=rugged%20dual-cab%20ute%20on%20a%20remote%20Cape%20York%20Peninsula%20track%20Queensland%2C%20tropical%20savanna%20landscape%2C%20termite%20mounds%2C%20solar%20panel%20on%20canopy%2C%20dramatic%20tropical%20sky%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-qld-ute-01&orientation=portrait",
  "queensland-tropical--caravan": "https://readdy.ai/api/search-image?query=caravan%20parked%20beside%20a%20tropical%20Queensland%20river%2C%20palm%20trees%20and%20tropical%20vegetation%2C%20solar%20panel%20on%20roof%2C%20warm%20golden%20afternoon%20light%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-qld-caravan-01&orientation=portrait",

  // ── Coastal NSW ────────────────────────────────────────────────────────────
  "coastal-nsw": "https://readdy.ai/api/search-image?query=stunning%20New%20South%20Wales%20coastal%20headland%20at%20sunrise%2C%20turquoise%20ocean%20meeting%20golden%20cliffs%2C%20a%20campervan%20parked%20at%20a%20scenic%20lookout%20with%20solar%20panels%20on%20roof%2C%20soft%20morning%20light%2C%20photorealistic%2C%20cinematic%2C%20warm%20coastal%20tones&width=900&height=1080&seq=auth-coastal-nsw-01&orientation=portrait",
  "coastal-nsw--boat": "https://readdy.ai/api/search-image?query=sailing%20yacht%20anchored%20in%20a%20crystal%20clear%20NSW%20coastal%20bay%2C%20turquoise%20Pacific%20water%2C%20white%20sand%20beach%2C%20eucalyptus%20covered%20headland%2C%20solar%20panels%20on%20stern%20arch%2C%20photorealistic%2C%20cinematic%20portrait%2C%20Australian%20east%20coast%20sailing&width=900&height=1080&seq=auth-nsw-boat-01&orientation=portrait",
  "coastal-nsw--campervan": "https://readdy.ai/api/search-image?query=converted%20campervan%20parked%20on%20a%20NSW%20coastal%20headland%20overlooking%20the%20Pacific%20Ocean%2C%20bleached%20white%20sand%20beach%20below%2C%20coastal%20eucalyptus%20trees%2C%20solar%20panels%20on%20van%20roof%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-nsw-van-01&orientation=portrait",
  "coastal-nsw--cabin": "https://readdy.ai/api/search-image?query=beach%20shack%20off-grid%20cabin%20on%20a%20remote%20NSW%20coastal%20property%2C%20solar%20panels%20on%20corrugated%20iron%20roof%2C%20coastal%20eucalyptus%20trees%2C%20Pacific%20Ocean%20visible%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-nsw-cabin-01&orientation=portrait",

  // ── Outback ────────────────────────────────────────────────────────────────
  "outback": "https://readdy.ai/api/search-image?query=vast%20Australian%20outback%20landscape%20at%20golden%20hour%2C%20red%20desert%20plains%20stretching%20to%20the%20horizon%2C%20a%20lone%204WD%20with%20rooftop%20solar%20panels%20on%20a%20dusty%20track%2C%20spinifex%20grass%2C%20dramatic%20orange%20sky%2C%20photorealistic%2C%20cinematic%20wide%20angle%2C%20warm%20amber%20tones&width=900&height=1080&seq=auth-outback-01&orientation=portrait",
  "outback--ute": "https://readdy.ai/api/search-image?query=rugged%20dual-cab%20ute%20with%20aluminium%20canopy%20and%20solar%20panels%20on%20a%20remote%20red%20dirt%20outback%20track%2C%20spinifex%20grass%2C%20dramatic%20orange%20sunset%20sky%2C%20photorealistic%2C%20cinematic%20portrait%2C%20warm%20amber%20tones&width=900&height=1080&seq=auth-outback-ute-01&orientation=portrait",
  "outback--campervan": "https://readdy.ai/api/search-image?query=converted%20campervan%20on%20a%20dusty%20outback%20dirt%20road%2C%20red%20desert%20plains%2C%20solar%20panels%20on%20roof%2C%20dramatic%20orange%20sky%2C%20photorealistic%2C%20cinematic%20portrait%2C%20warm%20amber%20tones&width=900&height=1080&seq=auth-outback-van-01&orientation=portrait",
  "outback--caravan": "https://readdy.ai/api/search-image?query=caravan%20parked%20on%20a%20remote%20outback%20track%2C%20red%20earth%2C%20spinifex%20grass%2C%20solar%20panel%20on%20roof%2C%20dramatic%20wide%20sky%2C%20photorealistic%2C%20cinematic%20portrait%2C%20warm%20outback%20tones&width=900&height=1080&seq=auth-outback-caravan-01&orientation=portrait",

  // ── South Australia ────────────────────────────────────────────────────────
  "south-australia": "https://readdy.ai/api/search-image?query=South%20Australia%20wine%20country%20rolling%20hills%20at%20golden%20hour%2C%20limestone%20cliffs%20and%20native%20scrubland%2C%20a%20campervan%20with%20rooftop%20solar%20panels%20on%20a%20winding%20country%20road%2C%20warm%20amber%20light%2C%20photorealistic%2C%20cinematic&width=900&height=1080&seq=auth-sa-01&orientation=portrait",
  "south-australia--boat": "https://readdy.ai/api/search-image?query=sailing%20yacht%20anchored%20in%20a%20calm%20Eyre%20Peninsula%20bay%20South%20Australia%2C%20clear%20turquoise%20water%2C%20limestone%20cliffs%2C%20solar%20panels%20on%20stern%20arch%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-sa-boat-01&orientation=portrait",

  // ── Temperate South ────────────────────────────────────────────────────────
  "temperate-south": "https://readdy.ai/api/search-image?query=rustic%20off-grid%20cabin%20nestled%20in%20dense%20mountain%20ash%20forest%20in%20the%20Dandenong%20Ranges%20Victoria%20Australia%2C%20solar%20panels%20on%20corrugated%20iron%20roof%2C%20tall%20eucalyptus%20trees%2C%20misty%20morning%20light%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-vic-01&orientation=portrait",
  "temperate-south--boat": "https://readdy.ai/api/search-image?query=sailing%20yacht%20anchored%20in%20a%20calm%20Tasmanian%20bay%2C%20wild%20rugged%20coastline%2C%20dense%20temperate%20rainforest%20on%20hills%2C%20solar%20panels%20on%20stern%20arch%2C%20overcast%20moody%20sky%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-vic-boat-01&orientation=portrait",
  "temperate-south--campervan": "https://readdy.ai/api/search-image?query=converted%20campervan%20parked%20on%20the%20Great%20Ocean%20Road%20Victoria%20Australia%2C%20dramatic%20limestone%20cliffs%20and%20Southern%20Ocean%20visible%2C%20solar%20panels%20on%20van%20roof%2C%20overcast%20moody%20sky%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-vic-van-01&orientation=portrait",
  "temperate-south--cabin": "https://readdy.ai/api/search-image?query=rustic%20off-grid%20cabin%20in%20dense%20mountain%20ash%20forest%20Dandenong%20Ranges%20Victoria%2C%20solar%20panels%20on%20corrugated%20iron%20roof%2C%20tall%20eucalyptus%20trees%2C%20misty%20morning%20light%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-vic-cabin-01&orientation=portrait",

  // ── Nordic ─────────────────────────────────────────────────────────────────
  "nordic": "https://readdy.ai/api/search-image?query=dramatic%20Scandinavian%20fjord%20landscape%20with%20snow-capped%20mountains%20reflecting%20in%20still%20water%2C%20a%20cosy%20off-grid%20cabin%20with%20solar%20panels%20on%20the%20roof%20surrounded%20by%20pine%20forest%2C%20soft%20northern%20light%2C%20photorealistic%2C%20cinematic%2C%20cool%20blue%20and%20white%20tones&width=900&height=1080&seq=auth-nordic-01&orientation=portrait",
  "nordic--boat": "https://readdy.ai/api/search-image?query=wooden%20sailing%20boat%20anchored%20in%20a%20Norwegian%20fjord%2C%20steep%20mountain%20walls%20rising%20from%20dark%20water%2C%20solar%20panels%20on%20cabin%20roof%2C%20overcast%20Nordic%20sky%2C%20photorealistic%2C%20cinematic%20portrait%2C%20dramatic%20fjord%20scenery&width=900&height=1080&seq=auth-nordic-boat-01&orientation=portrait",
  "nordic--campervan": "https://readdy.ai/api/search-image?query=converted%20Volkswagen%20van%20parked%20on%20a%20Scandinavian%20forest%20road%2C%20birch%20trees%20in%20autumn%20gold%2C%20solar%20panels%20on%20roof%2C%20misty%20morning%20light%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-nordic-van-01&orientation=portrait",
  "nordic--cabin": "https://readdy.ai/api/search-image?query=Scandinavian%20off-grid%20cabin%20on%20a%20Norwegian%20fjord%2C%20birch%20trees%20surrounding%2C%20solar%20panels%20on%20turf%20roof%2C%20still%20dark%20fjord%20water%2C%20dramatic%20mountain%20backdrop%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-nordic-cabin-01&orientation=portrait",

  // ── Mediterranean ──────────────────────────────────────────────────────────
  "mediterranean": "https://readdy.ai/api/search-image?query=sun-drenched%20Mediterranean%20hillside%20with%20olive%20groves%20and%20terracotta%20rooftops%2C%20a%20converted%20van%20with%20solar%20panels%20parked%20on%20a%20scenic%20coastal%20road%20overlooking%20the%20sea%2C%20warm%20golden%20light%2C%20photorealistic%2C%20cinematic&width=900&height=1080&seq=auth-med-01&orientation=portrait",
  "mediterranean--boat": "https://readdy.ai/api/search-image?query=classic%20wooden%20sailing%20yacht%20anchored%20in%20a%20turquoise%20Greek%20island%20bay%2C%20white%20limestone%20cliffs%2C%20solar%20panels%20on%20stern%20arch%2C%20clear%20blue%20Mediterranean%20water%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-med-boat-01&orientation=portrait",
  "mediterranean--campervan": "https://readdy.ai/api/search-image?query=converted%20campervan%20parked%20on%20a%20coastal%20road%20in%20southern%20France%2C%20lavender%20fields%20visible%2C%20Mediterranean%20Sea%20in%20background%2C%20solar%20panels%20on%20van%20roof%2C%20warm%20golden%20light%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-med-van-01&orientation=portrait",

  // ── Aotearoa ───────────────────────────────────────────────────────────────
  "aotearoa": "https://readdy.ai/api/search-image?query=dramatic%20New%20Zealand%20fiord%20landscape%20with%20steep%20green%20cliffs%20and%20dark%20water%2C%20a%20campervan%20with%20solar%20panels%20parked%20on%20a%20scenic%20road%2C%20misty%20mountains%2C%20photorealistic%2C%20cinematic%20portrait%2C%20lush%20green%20NZ%20scenery&width=900&height=1080&seq=auth-nz-01&orientation=portrait",
  "aotearoa--boat": "https://readdy.ai/api/search-image?query=classic%20New%20Zealand%20wooden%20sailing%20yacht%20anchored%20in%20the%20Marlborough%20Sounds%2C%20deep%20jade%20green%20fiord%20water%2C%20native%20bush%20covered%20hills%2C%20solar%20panels%20on%20stern%20arch%2C%20golden%20afternoon%20light%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-nz-boat-01&orientation=portrait",
  "aotearoa--campervan": "https://readdy.ai/api/search-image?query=converted%20campervan%20parked%20on%20a%20gravel%20road%20overlooking%20a%20dramatic%20New%20Zealand%20fiord%2C%20Milford%20Sound%20style%20steep%20cliffs%20and%20dark%20green%20water%2C%20solar%20panels%20on%20van%20roof%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-nz-van-01&orientation=portrait",

  // ── Coastal (global) ───────────────────────────────────────────────────────
  "coastal": "https://readdy.ai/api/search-image?query=Where%20the%20land%20meets%20the%20sea%2C%20deep%20ocean%20teal%20water%2C%20amber%20gold%20dunes%2C%20a%20campervan%20with%20solar%20panels%20parked%20on%20a%20coastal%20headland%2C%20dramatic%20ocean%20view%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-coastal-01&orientation=portrait",
  "coastal--boat": "https://readdy.ai/api/search-image?query=sailing%20yacht%20anchored%20in%20a%20calm%20tropical%20bay%2C%20turquoise%20water%2C%20palm-fringed%20beach%2C%20solar%20panels%20on%20stern%20arch%2C%20warm%20afternoon%20light%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-coastal-boat-01&orientation=portrait",
  "coastal--campervan": "https://readdy.ai/api/search-image?query=converted%20campervan%20parked%20on%20a%20coastal%20headland%2C%20dramatic%20ocean%20view%2C%20solar%20panels%20on%20van%20roof%2C%20golden%20sunset%20sky%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-coastal-van-01&orientation=portrait",

  // ── Pacific Northwest ──────────────────────────────────────────────────────
  "pacific-nw": "https://readdy.ai/api/search-image?query=Pacific%20Northwest%20old-growth%20forest%20with%20towering%20Douglas%20firs%20and%20misty%20mountains%2C%20a%20rugged%204WD%20with%20rooftop%20solar%20panels%20on%20a%20forest%20track%2C%20moody%20green%20light%20filtering%20through%20the%20canopy%2C%20photorealistic%2C%20cinematic&width=900&height=1080&seq=auth-pnw-01&orientation=portrait",
  "pacific-nw--boat": "https://readdy.ai/api/search-image?query=wooden%20sailboat%20anchored%20in%20a%20calm%20British%20Columbia%20inlet%2C%20Salish%20Sea%2C%20forested%20mountains%20rising%20from%20the%20water%2C%20solar%20panels%20on%20stern%20arch%2C%20overcast%20Pacific%20Northwest%20sky%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-pnw-boat-01&orientation=portrait",
  "pacific-nw--campervan": "https://readdy.ai/api/search-image?query=converted%20Sprinter%20van%20parked%20on%20a%20forest%20service%20road%20in%20the%20Pacific%20Northwest%2C%20towering%20Douglas%20fir%20trees%2C%20solar%20panels%20on%20van%20roof%2C%20misty%20morning%20light%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-pnw-van-01&orientation=portrait",

  // ── Fynbos / South Africa ──────────────────────────────────────────────────
  "fynbos": "https://readdy.ai/api/search-image?query=South%20African%20Cape%20fynbos%20landscape%2C%20honey%20gold%20protea%20flowers%2C%20dusty%20teal%20coastline%2C%20a%204WD%20with%20solar%20panels%20on%20a%20Cape%20coastal%20road%2C%20warm%20afternoon%20light%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-fynbos-01&orientation=portrait",
  "fynbos--boat": "https://readdy.ai/api/search-image?query=wooden%20sailing%20yacht%20anchored%20in%20a%20Cape%20Town%20bay%2C%20Table%20Mountain%20backdrop%2C%20solar%20panels%20on%20stern%20arch%2C%20clear%20blue%20Atlantic%20water%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-fynbos-boat-01&orientation=portrait",

  // ── Earthy (default style) ─────────────────────────────────────────────────
  "earthy": "https://readdy.ai/api/search-image?query=dramatic%20aerial%20view%20of%20solar%20panels%20on%20a%20van%20rooftop%20at%20golden%20hour%2C%20lush%20green%20valley%20below%2C%20warm%20earthy%20tones%2C%20cinematic%20wide%20angle%2C%20photorealistic%2C%20rich%20greens%20and%20amber%20light&width=900&height=1080&seq=auth-earthy-01&orientation=portrait",
  "earthy--boat": "https://readdy.ai/api/search-image?query=sailing%20yacht%20anchored%20in%20a%20calm%20bay%2C%20lush%20green%20hills%20surrounding%2C%20solar%20panels%20on%20stern%20arch%2C%20warm%20golden%20afternoon%20light%2C%20photorealistic%2C%20cinematic%20portrait%2C%20earthy%20warm%20tones&width=900&height=1080&seq=auth-earthy-boat-01&orientation=portrait",

  // ── Savanna ────────────────────────────────────────────────────────────────
  "savanna": "https://readdy.ai/api/search-image?query=East%20African%20savanna%20at%20golden%20hour%2C%20acacia%20trees%20silhouetted%2C%20a%20Land%20Cruiser%204WD%20with%20solar%20panels%20on%20a%20remote%20track%2C%20dramatic%20big%20sky%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-savanna-01&orientation=portrait",

  // ── Tropical Monsoon ───────────────────────────────────────────────────────
  "tropical-monsoon": "https://readdy.ai/api/search-image?query=dense%20tropical%20jungle%20in%20Southeast%20Asia%2C%20a%20converted%20van%20with%20solar%20panels%20on%20a%20remote%20jungle%20road%2C%20warm%20humid%20light%2C%20photorealistic%2C%20cinematic%20portrait%2C%20lush%20tropical%20greens&width=900&height=1080&seq=auth-trop-01&orientation=portrait",
  "tropical-monsoon--boat": "https://readdy.ai/api/search-image?query=traditional%20wooden%20sailing%20boat%20anchored%20in%20a%20turquoise%20Philippine%20island%20bay%2C%20tropical%20jungle%20covered%20islands%2C%20solar%20panels%20on%20cabin%20roof%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-trop-boat-01&orientation=portrait",

  // ── UK Moorland ────────────────────────────────────────────────────────────
  "uk-moorland": "https://readdy.ai/api/search-image?query=stone%20cottage%20off-grid%20on%20Scottish%20moorland%2C%20heather%20in%20bloom%20purple%20and%20green%2C%20solar%20panels%20on%20slate%20roof%2C%20dramatic%20overcast%20Highland%20sky%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-uk-01&orientation=portrait",
  "uk-moorland--boat": "https://readdy.ai/api/search-image?query=classic%20British%20narrowboat%20on%20a%20Scottish%20loch%2C%20solar%20panels%20on%20cabin%20roof%2C%20heather%20covered%20hills%20surrounding%2C%20still%20dark%20water%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-uk-boat-01&orientation=portrait",

  // ── California SW ──────────────────────────────────────────────────────────
  "california-sw": "https://readdy.ai/api/search-image?query=converted%20Sprinter%20van%20parked%20on%20a%20golden%20California%20coastal%20highway%2C%20Pacific%20Ocean%20visible%2C%20golden%20hills%20in%20background%2C%20solar%20panels%20on%20van%20roof%2C%20warm%20afternoon%20light%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-ca-01&orientation=portrait",
  "california-sw--boat": "https://readdy.ai/api/search-image?query=sailing%20yacht%20anchored%20in%20a%20calm%20California%20bay%2C%20golden%20hills%20surrounding%2C%20solar%20panels%20on%20stern%20arch%2C%20warm%20afternoon%20light%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-ca-boat-01&orientation=portrait",

  // ── Great Plains ───────────────────────────────────────────────────────────
  "great-plains": "https://readdy.ai/api/search-image?query=vast%20American%20Great%20Plains%20at%20golden%20hour%2C%20golden%20prairie%20grass%2C%20a%20pickup%20truck%20camper%20with%20solar%20panels%20on%20a%20remote%20highway%2C%20dramatic%20big%20sky%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-gp-01&orientation=portrait",

  // ── Rocky Mountain ─────────────────────────────────────────────────────────
  "rocky-mountain": "https://readdy.ai/api/search-image?query=rustic%20off-grid%20log%20cabin%20in%20a%20Colorado%20aspen%20forest%20in%20autumn%2C%20brilliant%20gold%20and%20orange%20foliage%2C%20solar%20panels%20on%20metal%20roof%2C%20Rocky%20Mountain%20peaks%20in%20background%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-rm-01&orientation=portrait",

  // ── Patagonia ──────────────────────────────────────────────────────────────
  "patagonia": "https://readdy.ai/api/search-image?query=converted%20van%20on%20a%20remote%20Patagonian%20gravel%20road%2C%20dramatic%20wind-swept%20landscape%2C%20Torres%20del%20Paine%20peaks%20visible%2C%20solar%20panels%20on%20van%20roof%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-pat-01&orientation=portrait",
  "patagonia--boat": "https://readdy.ai/api/search-image?query=sailing%20yacht%20anchored%20in%20a%20Patagonian%20fjord%20Chile%2C%20dramatic%20glacier%20and%20mountain%20backdrop%2C%20solar%20panels%20on%20stern%20arch%2C%20still%20dark%20water%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-pat-boat-01&orientation=portrait",

  // ── Desert Oasis ───────────────────────────────────────────────────────────
  "desert-oasis": "https://readdy.ai/api/search-image?query=converted%20Land%20Cruiser%204WD%20camper%20on%20a%20remote%20Jordanian%20desert%20track%2C%20Wadi%20Rum%20red%20rock%20landscape%2C%20solar%20panel%20on%20roof%20rack%2C%20dramatic%20desert%20sky%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-desert-01&orientation=portrait",

  // ── Andes Amazon ───────────────────────────────────────────────────────────
  "andes-amazon": "https://readdy.ai/api/search-image?query=converted%20van%20on%20a%20remote%20Andean%20mountain%20road%20in%20Peru%2C%20dramatic%20Andes%20peaks%2C%20terraced%20fields%2C%20solar%20panels%20on%20van%20roof%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-andes-01&orientation=portrait",
  "andes-amazon--boat": "https://readdy.ai/api/search-image?query=wooden%20river%20boat%20on%20the%20Amazon%20River%20Brazil%2C%20dense%20jungle%20on%20both%20banks%2C%20solar%20panels%20on%20cabin%20roof%2C%20warm%20humid%20light%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-andes-boat-01&orientation=portrait",

  // ── Indian Subcontinent ────────────────────────────────────────────────────
  "indian-subcontinent": "https://readdy.ai/api/search-image?query=off-grid%20stone%20cottage%20in%20the%20Himalayan%20foothills%20of%20northern%20India%2C%20terraced%20fields%20surrounding%2C%20solar%20panels%20on%20slate%20roof%2C%20dramatic%20mountain%20backdrop%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-india-01&orientation=portrait",
  "indian-subcontinent--boat": "https://readdy.ai/api/search-image?query=traditional%20wooden%20houseboat%20on%20the%20Kerala%20backwaters%20India%2C%20lush%20green%20palm%20trees%2C%20solar%20panels%20on%20thatched%20roof%2C%20calm%20still%20water%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-india-boat-01&orientation=portrait",

  // ── East Asian ─────────────────────────────────────────────────────────────
  "east-asian": "https://readdy.ai/api/search-image?query=minimalist%20off-grid%20cabin%20in%20a%20Japanese%20bamboo%20forest%2C%20solar%20panels%20on%20clean%20modern%20roof%2C%20misty%20mountain%20backdrop%2C%20photorealistic%2C%20cinematic%20portrait%2C%20Japanese%20minimalism&width=900&height=1080&seq=auth-ea-01&orientation=portrait",

  // ── Highveld ───────────────────────────────────────────────────────────────
  "highveld": "https://readdy.ai/api/search-image?query=off-grid%20homestead%20on%20the%20South%20African%20Highveld%2C%20vast%20golden%20dry%20grassland%2C%20dramatic%20thunderstorm%20building%20on%20the%20horizon%2C%20solar%20panels%20on%20corrugated%20iron%20roof%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-highveld-01&orientation=portrait",

  // ── Dark Forest ────────────────────────────────────────────────────────────
  "dark-forest": "https://readdy.ai/api/search-image?query=rustic%20off-grid%20cabin%20deep%20in%20a%20dark%20ancient%20forest%2C%20solar%20panels%20on%20roof%2C%20ember%20firelight%20glowing%20through%20windows%2C%20misty%20forest%20atmosphere%2C%20photorealistic%2C%20cinematic%20portrait%2C%20deep%20greens%20and%20warm%20ember%20tones&width=900&height=1080&seq=auth-darkforest-01&orientation=portrait",

  // ── Eastern Seaboard ───────────────────────────────────────────────────────
  "eastern-seaboard": "https://readdy.ai/api/search-image?query=rustic%20off-grid%20cabin%20in%20a%20New%20England%20maple%20forest%20in%20autumn%2C%20brilliant%20red%20and%20orange%20foliage%2C%20solar%20panels%20on%20metal%20roof%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-es-01&orientation=portrait",
  "eastern-seaboard--boat": "https://readdy.ai/api/search-image?query=classic%20wooden%20lobster%20boat%20converted%20to%20liveaboard%20in%20a%20Nova%20Scotia%20harbour%2C%20solar%20panels%20on%20cabin%20roof%2C%20autumn%20foliage%20on%20hillside%20behind%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-es-boat-01&orientation=portrait",

  // ── Default fallback ───────────────────────────────────────────────────────
  "default": "https://readdy.ai/api/search-image?query=dramatic%20aerial%20view%20of%20a%20campervan%20with%20rooftop%20solar%20panels%20parked%20at%20a%20stunning%20mountain%20vista%20at%20golden%20hour%2C%20vast%20wilderness%20landscape%2C%20warm%20amber%20and%20green%20tones%2C%20cinematic%20wide%20angle%2C%20photorealistic&width=900&height=1080&seq=auth-default-01&orientation=portrait",
  "default--boat": "https://readdy.ai/api/search-image?query=sailing%20yacht%20anchored%20in%20a%20stunning%20bay%20with%20mountains%20behind%2C%20solar%20panels%20on%20stern%20arch%2C%20golden%20afternoon%20light%2C%20photorealistic%2C%20cinematic%20portrait%2C%20beautiful%20off-grid%20sailing%20life&width=900&height=1080&seq=auth-default-boat-01&orientation=portrait",
  "default--cabin": "https://readdy.ai/api/search-image?query=beautiful%20off-grid%20cabin%20in%20a%20forest%20clearing%2C%20solar%20panels%20on%20roof%2C%20warm%20glowing%20windows%20at%20dusk%2C%20surrounded%20by%20wilderness%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-default-cabin-01&orientation=portrait",
  "default--tiny-home": "https://readdy.ai/api/search-image?query=beautiful%20tiny%20home%20on%20wheels%20with%20solar%20panels%20on%20roof%2C%20parked%20in%20a%20scenic%20forest%20clearing%2C%20warm%20afternoon%20light%2C%20photorealistic%2C%20cinematic%20portrait&width=900&height=1080&seq=auth-default-tiny-01&orientation=portrait",
};

/**
 * Get the auth hero image for a given palette and optional setup type.
 *
 * Priority:
 *   1. `${paletteId}--${setupType}` — exact palette + setup type match
 *   2. `${paletteId}` — palette only (no setup type match)
 *   3. `default--${setupType}` — generic image for this setup type
 *   4. `default` — global fallback
 */
export function getAuthHeroImage(paletteId: string, setupType?: string | null): string {
  // 1. Exact combo match
  if (setupType) {
    const comboKey = `${paletteId}--${setupType}`;
    if (PALETTE_AUTH_IMAGES[comboKey]) return PALETTE_AUTH_IMAGES[comboKey];
  }
  // 2. Palette-only match
  if (PALETTE_AUTH_IMAGES[paletteId]) return PALETTE_AUTH_IMAGES[paletteId];
  // 3. Generic setup type fallback
  if (setupType) {
    const genericKey = `default--${setupType}`;
    if (PALETTE_AUTH_IMAGES[genericKey]) return PALETTE_AUTH_IMAGES[genericKey];
  }
  // 4. Global default
  return PALETTE_AUTH_IMAGES["default"];
}

// ── Email typo suggestion UI helper ──────────────────────────────────────────
// Returns props needed to render the suggestion banner consistently.
export interface EmailSuggestionProps {
  suggestion: string;
  onAccept: () => void;
  onDismiss: () => void;
}

// ── Read onboarding setup type from localStorage ──────────────────────────────
// Used by auth pages to personalise the hero image before login.
import { safeParseJson } from "@/lib/safeStorage";

export function getOnboardingSetupType(): string | null {
  const raw = localStorage.getItem("offgrid_onboarding_v1");
  const data = safeParseJson(raw, null) as { setupType?: string | null } | null;
  return data?.setupType ?? null;
}
