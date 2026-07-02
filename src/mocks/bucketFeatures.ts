/**
 * bucketFeatures.ts — Feature preview images for the 4 bucket cards.
 * All images use warm earthy tones matching the site palette (ochre, amber, sage).
 * No fictional stats — counts are derived from bucketRegistry.ts at runtime.
 */

export interface BucketImage {
  src: string;
  alt: string;
  caption?: string;
}

export interface BucketPreviewData {
  bucketId: string;
  coverImage: BucketImage;
  featureImages: BucketImage[];
}

export const BUCKET_PREVIEWS: BucketPreviewData[] = [
  {
    bucketId: "myRig",
    coverImage: {
      src: "https://readdy.ai/api/search-image?query=A%20single%20white%20high%20roof%20Mercedes%20Sprinter%20camper%20van%20conversion%20photographed%20from%20a%20low%20rear%20three-quarter%20angle%20looking%20upward%2C%20parked%20alone%20in%20a%20narrow%20red%20sandstone%20canyon%20at%20golden%20hour%2C%20the%20vans%20rear%20doors%20open%20revealing%20organized%20timber%20interior%20build%20with%20warm%20amber%20LED%20lighting%2C%20roof%20solar%20panels%20visible%20from%20below%2C%20towering%20canyon%20walls%20on%20both%20sides%20casting%20dramatic%20warm%20shadows%2C%20red%20ochre%20sand%20and%20ancient%20rock%20formations%20in%20foreground%2C%20vast%20empty%20desert%20landscape%20with%20absolutely%20no%20other%20vehicles%20anywhere%2C%20warm%20burnt%20sienna%20and%20amber%20sunset%20tones%20throughout%20the%20frame%2C%20professional%20automotive%20adventure%20photography%20from%20a%20worms%20eye%20perspective%2C%20sharp%20focus%20on%20van%20body%2C%20cinematic%20composition%20that%20makes%20it%20physically%20impossible%20for%20another%20vehicle%20to%20be%20in%20frame&width=800&height=500&seq=myrig-van-cover-005&orientation=landscape",
      alt: "White Sprinter camper van seen from low rear three-quarter angle inside red sandstone canyon at golden hour with rear doors open and solar panels visible",
      caption: "Your system. Your build. Your documentation.",
    },
    featureImages: [
      {
        src: "https://readdy.ai/api/search-image?query=Monocrystalline%20solar%20panels%20cleanly%20mounted%20on%20a%20high%20roof%20white%20camper%20van%20conversion%20in%20warm%20afternoon%20sunlight%2C%20earthy%20amber%20and%20ochre%20tones%2C%20professional%20product%20photography%2C%20shallow%20depth%20of%20field%2C%20simple%20sky%20background&width=600&height=400&seq=myrig-solar-002&orientation=landscape",
        alt: "Solar panels mounted on roof of white camper van conversion in warm afternoon light",
        caption: "Solar Planning",
      },
      {
        src: "https://readdy.ai/api/search-image?query=Neatly%20stacked%20LiFePO4%20battery%20modules%20installed%20in%20a%20timber%20battery%20box%20inside%20a%20camper%20van%20conversion%2C%20visible%20copper%20busbars%20and%20tidy%20cable%20management%2C%20warm%20natural%20light%20coming%20from%20a%20window%2C%20earthy%20amber%20tones%2C%20professional%20interior%20build%20photography%2C%20shallow%20depth%20of%20field&width=600&height=400&seq=myrig-battery-002&orientation=landscape",
        alt: "LiFePO4 battery modules in timber battery box with copper busbars inside camper van",
        caption: "Battery Sizing",
      },
      {
        src: "https://readdy.ai/api/search-image?query=Organized%20electrical%20panel%20with%20labeled%20breakers%2C%20marine-grade%20fuse%20holders%20and%20tidy%20copper%20cable%20runs%20mounted%20on%20a%20painted%20steel%20surface%20inside%20a%20camper%20van%20conversion%2C%20warm%20studio%20lighting%2C%20earthy%20amber%20tone%20background%2C%20professional%20van%20build%20photography%2C%20shallow%20depth%20of%20field&width=600&height=400&seq=myrig-fuses-002&orientation=landscape",
        alt: "Organized electrical panel with labeled breakers and copper cable runs in camper van",
        caption: "Cable & Fuse",
      },
      {
        src: "https://readdy.ai/api/search-image?query=Victron%20Energy%20color%20touch%20screen%20monitor%20displaying%20battery%20state%20of%20charge%20and%20solar%20input%20watts%20mounted%20on%20a%20clean%20timber%20panel%20wall%20inside%20a%20camper%20van%2C%20warm%20natural%20interior%20lighting%2C%20earthy%20amber%20tones%2C%20professional%20product%20photography%2C%20shallow%20depth%20of%20field%2C%20simple%20neutral%20background&width=600&height=400&seq=myrig-monitor-002&orientation=landscape",
        alt: "Victron color touch screen monitor showing battery SOC and solar watts inside camper van",
        caption: "Live Monitoring",
      },
    ],
  },
  {
    bucketId: "onTheRoad",
    coverImage: {
      src: "https://readdy.ai/api/search-image?query=A%20wide%20scenic%20landscape%20of%20a%20remote%20free%20campsite%20at%20golden%20hour%20sunset%20with%20a%20single%20camper%20van%20small%20in%20the%20frame%20near%20a%20campfire%20ring%2C%20vast%20open%20space%20with%20golden%20ochre%20grass%20and%20scattered%20eucalyptus%20trees%2C%20sweeping%20amber%20and%20rust%20toned%20hills%20in%20the%20background%2C%20the%20camper%20van%20is%20a%20small%20element%20in%20a%20wide%20warm%20toned%20landscape%2C%20warm%20earthy%20tones%20throughout%20of%20amber%20sage%20and%20burnt%20orange%2C%20absolutely%20no%20cool%20blue%20sky%20or%20purple%20tones%20anywhere%2C%20professional%20travel%20documentary%20photography%2C%20shallow%20depth%20of%20field%20on%20the%20landscape%2C%20cinematic%20warm%20light&width=800&height=500&seq=road-van-cover-003&orientation=landscape",
      alt: "White Ford Transit camper van at remote pine tree campsite with rear doors open at sunset",
      caption: "Trips. Campsites. Live monitoring.",
    },
    featureImages: [
      {
        src: "https://readdy.ai/api/search-image?query=A%20dark%20grey%20Volkswagen%20Crafter%20camper%20van%20driving%20along%20a%20scenic%20winding%20coastal%20road%20with%20rolling%20green%20hills%20in%20the%20background%20under%20clear%20blue%20sky%2C%20warm%20natural%20daylight%2C%20earthy%20ochre%20and%20sage%20tones%20in%20surrounding%20landscape%2C%20professional%20automotive%20travel%20photography%2C%20shallow%20depth%20of%20field&width=600&height=400&seq=road-trip-002&orientation=landscape",
        alt: "Dark grey Volkswagen Crafter camper van on a scenic winding coastal road with green hills",
        caption: "Trip Planner",
      },
      {
        src: "https://readdy.ai/api/search-image?query=A%20compact%20camper%20van%20parked%20at%20a%20flat%20grassy%20free%20camp%20spot%20surrounded%20by%20eucalyptus%20trees%20with%20a%20small%20fire%20ring%20and%20camp%20chairs%20set%20up%20nearby%2C%20warm%20afternoon%20sunlight%2C%20earthy%20ochre%20amber%20and%20sage%20green%20tones%2C%20professional%20outdoor%20lifestyle%20photography%2C%20shallow%20depth%20of%20field&width=600&height=400&seq=road-camp-002&orientation=landscape",
        alt: "Compact camper van at a grassy free camp spot with eucalyptus trees and camp chairs",
        caption: "Campsite Finder",
      },
      {
        src: "https://readdy.ai/api/search-image?query=A%20white%20high%20roof%20Sprinter%20camper%20van%20parked%20on%20a%20hilltop%20with%20a%20panoramic%20view%20of%20a%20golden%20valley%20below%2C%20solar%20panels%20deployed%20on%20the%20roof%20rack%2C%20bright%20warm%20mid-day%20sunlight%2C%20earthy%20amber%20and%20sage%20tones%20in%20rolling%20landscape%2C%20professional%20adventure%20travel%20photography%2C%20shallow%20depth%20of%20field&width=600&height=400&seq=road-solar-002&orientation=landscape",
        alt: "White Sprinter camper van on hilltop with solar panels and panoramic golden valley view",
        caption: "Solar Forecast",
      },
      {
        src: "https://readdy.ai/api/search-image?query=A%20camper%20van%20parked%20at%20a%20sandy%20beach%20with%20turquoise%20calm%20water%2C%20a%20surfboard%20leaning%20against%20the%20van%20and%20the%20sliding%20side%20door%20open%20with%20view%20of%20a%20cozy%20interior%2C%20warm%20golden%20sunrise%20lighting%2C%20earthy%20amber%20ochre%20tones%20in%20the%20scene%2C%20professional%20lifestyle%20travel%20photography%2C%20shallow%20depth%20of%20field&width=600&height=400&seq=road-beach-002&orientation=landscape",
        alt: "Camper van at sandy beach with surfboard leaning against van and cozy interior visible",
        caption: "Adventure Pins",
      },
    ],
  },
  {
    bucketId: "community",
    coverImage: {
      src: "https://readdy.ai/api/search-image?query=A%20gathering%20of%20four%20diverse%20camper%20van%20builders%20standing%20around%20a%20campfire%20at%20dusk%20with%20three%20converted%20campervans%20parked%20in%20the%20background%20on%20a%20grassy%20field%2C%20warm%20amber%20firelight%20glow%2C%20earthy%20ochre%20sage%20and%20warm%20brown%20tones%20throughout%20the%20scene%2C%20professional%20outdoor%20lifestyle%20photography%2C%20shallow%20depth%20of%20field%2C%20welcoming%20friendly%20atmosphere&width=800&height=500&seq=comm-fire-cover-002&orientation=landscape",
      alt: "Diverse camper van builders standing around campfire at dusk with converted vans in the background on grassy field",
      caption: "Builders. Questions. Gear. Events.",
    },
    featureImages: [
      {
        src: "https://readdy.ai/api/search-image?query=Two%20people%20sitting%20inside%20a%20converted%20camper%20van%20looking%20at%20a%20tablet%20showing%20electrical%20diagrams%2C%20warm%20natural%20light%2C%20earthy%20amber%20and%20timber%20tones%20in%20the%20interior%2C%20professional%20candid%20lifestyle%20photography%2C%20shallow%20depth%20of%20field%2C%20friendly%20collaborative%20atmosphere&width=600&height=400&seq=comm-qa-002&orientation=landscape",
        alt: "Two people in camper van interior looking at tablet with electrical diagrams in warm light",
        caption: "Q&A Forum",
      },
      {
        src: "https://readdy.ai/api/search-image?query=The%20interior%20of%20a%20beautifully%20finished%20camper%20van%20conversion%20with%20custom%20light%20timber%20cabinets%2C%20LED%20strip%20lighting%2C%20a%20fold-out%20desk%20and%20cozy%20sleeping%20area%2C%20viewed%20from%20the%20doorway%2C%20warm%20amber%20natural%20light%2C%20earthy%20timber%20tones%2C%20professional%20interior%20photography%2C%20shallow%20depth%20of%20field&width=600&height=400&seq=comm-builds-002&orientation=landscape",
        alt: "Beautifully finished camper van interior with timber cabinets LED lighting and fold-out desk",
        caption: "Community Builds",
      },
      {
        src: "https://readdy.ai/api/search-image?query=A%20flat%20lay%20of%20second-hand%20van%20life%20gear%20including%20a%20solar%20charge%20controller%2C%20battery%20cables%2C%20fuse%20blocks%20and%20LED%20lights%20neatly%20arranged%20on%20a%20worn%20timber%20workbench%2C%20warm%20amber%20studio%20lighting%2C%20earthy%20ochre%20tones%2C%20professional%20product%20flat%20lay%20photography%2C%20shallow%20depth%20of%20field&width=600&height=400&seq=comm-market-002&orientation=landscape",
        alt: "Second-hand van life gear including charge controller and battery cables on timber workbench",
        caption: "Marketplace",
      },
      {
        src: "https://readdy.ai/api/search-image?query=A%20sunny%20van%20life%20meetup%20event%20with%20eight%20converted%20campervans%20of%20different%20sizes%20parked%20in%20a%20semicircle%20on%20a%20grassy%20paddock%20with%20people%20mingling%20and%20talking%20between%20them%2C%20warm%20afternoon%20sunlight%2C%20earthy%20ochre%20and%20sage%20tones%2C%20professional%20outdoor%20event%20photography%2C%20shallow%20depth%20of%20field&width=600&height=400&seq=comm-events-002&orientation=landscape",
        alt: "Van life meetup with eight campervans parked in semicircle on grassy paddock with people mingling",
        caption: "Events & Meetups",
      },
    ],
  },
  {
    bucketId: "learn",
    coverImage: {
      src: "https://readdy.ai/api/search-image?query=A%20clean%20timber%20workbench%20inside%20a%20workshop%20with%20a%20spiral%20bound%20electrical%20wiring%20notebook%20open%20showing%20hand-drawn%20circuit%20diagrams%2C%20a%20quality%20digital%20multimeter%20beside%20it%2C%20some%20copper%20cables%20and%20a%20coffee%20mug%2C%20warm%20amber%20workshop%20lighting%2C%20earthy%20timber%20and%20ochre%20tones%2C%20professional%20lifestyle%20flat%20lay%20photography%2C%20sharp%20focus%2C%20shallow%20depth%20of%20field%2C%20no%20blur%20no%20bokeh%20on%20the%20notebook&width=800&height=500&seq=learn-bench-cover-002&orientation=landscape",
      alt: "Timber workbench with open electrical wiring notebook showing circuit diagrams, multimeter and copper cables",
      caption: "The handbook — from first wire to certified build.",
    },
    featureImages: [
      {
        src: "https://readdy.ai/api/search-image?query=Close-up%20of%20hands%20using%20a%20wire%20stripper%20to%20strip%20copper%20cable%20insulation%20for%20a%20camper%20van%20electrical%20installation%20on%20a%20timber%20workbench%2C%20warm%20amber%20workshop%20lighting%2C%20earthy%20ochre%20and%20timber%20tones%2C%20professional%20sharp-focus%20craft%20photography%2C%20no%20blur%2C%20clean%20background&width=600&height=400&seq=learn-strip-002&orientation=landscape",
        alt: "Hands using wire stripper to strip copper cable insulation for camper van electrical installation",
        caption: "Electrical 101",
      },
      {
        src: "https://readdy.ai/api/search-image?query=A%20spiral%20bound%20technical%20electrical%20reference%20book%20open%20to%20pages%20showing%20solar%20panel%20wiring%20diagrams%20and%20energy%20calculations%20laid%20flat%20on%20a%20timber%20desk%20with%20a%20pencil%20and%20ruler%2C%20warm%20amber%20light%2C%20earthy%20timber%20and%20ochre%20tones%2C%20professional%20sharp%20flat%20lay%20photography%2C%20no%20blur&width=600&height=400&seq=learn-diagrams-002&orientation=landscape",
        alt: "Technical electrical reference book open to solar wiring diagrams and energy calculations on timber desk",
        caption: "Deep Dive",
      },
      {
        src: "https://readdy.ai/api/search-image?query=Hands%20crimping%20an%20Anderson%20plug%20connector%20onto%20copper%20cables%20on%20a%20timber%20workbench%20inside%20a%20van%20conversion%20workshop%2C%20warm%20amber%20light%2C%20earthy%20timber%20ochre%20tones%2C%20professional%20sharp-focus%20instructional%20photography%2C%20clean%20simple%20background%2C%20no%20blur&width=600&height=400&seq=learn-crimp-002&orientation=landscape",
        alt: "Hands crimping Anderson plug connector onto copper cables on timber workbench in van workshop",
        caption: "How-To Guides",
      },
      {
        src: "https://readdy.ai/api/search-image?query=A%20quality%20digital%20multimeter%20probes%20testing%20voltage%20across%20LiFePO4%20battery%20terminals%20in%20a%20camper%20van%20electrical%20system%2C%20a%20handwritten%20troubleshooting%20checklist%20visible%20beside%20it%20on%20the%20bench%2C%20warm%20amber%20workshop%20lighting%2C%20earthy%20timber%20and%20ochre%20tones%2C%20professional%20sharp%20technical%20photography%2C%20no%20blur%20on%20the%20multimeter%20display&width=600&height=400&seq=learn-meter-002&orientation=landscape",
        alt: "Digital multimeter probes testing voltage on LiFePO4 battery terminals with handwritten checklist",
        caption: "Troubleshooting",
      },
    ],
  },
];

export function getBucketPreview(bucketId: string): BucketPreviewData | undefined {
  return BUCKET_PREVIEWS.find((b) => b.bucketId === bucketId);
}