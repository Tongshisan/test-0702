export interface ToolLink { label: string; to: string; icon: string; }
export interface Step { title: string; detail: string; warning?: string; tip?: string; toolLink?: ToolLink; }
export interface Mistake {
  severity: "danger" | "warning" | "info";
  icon: string;
  title: string;
  short: string;
  detail: string;
  fix: string;
}
export interface Guide {
  id: string; category: string; title: string; subtitle: string;
  difficulty: "Beginner" | "Intermediate" | "Advanced"; time: string;
  icon: string; color: string; border: string; bg: string;
  tools: string[]; materials: string[]; steps: Step[]; safetyNote?: string;
  nextGuideId?: string;
  mistakes: Mistake[];
}

// ── AC GUIDES (Australia + UK) ────────────────────────────────────────────────
// ⚠️ CRITICAL SAFETY NOTICE: AC electrical work can be lethal.
// These guides are for educational purposes only. All AC installation work
// must be performed or verified by a licensed electrician in your jurisdiction.
// Never attempt AC wiring without proper training and certification.

const AC_GUIDES: Guide[] = [
  // ── 1. AU AC Safety Overview ───────────────────────────────────────────────
  {
    id: "au-ac-safety",
    category: "ac",
    title: "AC Safety in Australia — What You Can and Cannot Do Yourself",
    subtitle: "The legal boundary between DIY DC and licensed AC work in Australia. Know the rules before you touch a 240V wire.",
    difficulty: "Beginner",
    time: "12 min",
    icon: "ri-shield-check-line",
    color: "text-[#b84020]",
    border: "border-[#b84020]/20",
    bg: "bg-[#b84020]/5",
    tools: ["None — this is a reading guide"],
    materials: ["AS/NZS 3000 Wiring Rules (reference)", "AS/NZS 3001 (Caravans and Tents)"],
    safetyNote: "In Australia, any work on AC circuits (240V) must be performed by a licensed electrician. DIY AC wiring is illegal and voids insurance.",
    nextGuideId: "au-ng-bonding",
    steps: [
      { title: "Understand the legal boundary", detail: "In Australia, electrical work is divided into two categories: extra-low voltage (ELV, under 50V AC or 120V DC) and low voltage (LV, 240V AC). You can legally do ELV work yourself. LV work requires a licensed electrician. This means all 12V and 24V DC wiring in your van, caravan, or cabin is legal DIY. All 240V AC wiring is not." },
      { title: "Know the relevant standards", detail: "AS/NZS 3000 (the Wiring Rules) governs all electrical installations in Australia. AS/NZS 3001 specifically covers electrical installations in caravans and tents. These standards are not suggestions — they are referenced in state electrical safety Acts and non-compliance is a criminal offence.", tip: "You can purchase AS/NZS 3000 and AS/NZS 3001 from Standards Australia. They're expensive but essential reference material if you're managing an electrician." },
      { title: "What you CAN do yourself", detail: "You can legally: design your AC system layout, specify components, run DC cabling, install DC components (MPPT, battery, inverter), install AC outlets and inlets (but NOT connect them to 240V), and commission the DC side. You cannot: connect anything to 240V mains, install an AC distribution board, wire an RCD, or modify existing AC circuits.", warning: "Some states allow 'plug-in' appliances connected via a standard 10A plug without an electrician. But hardwired AC outlets, distribution boards, and shore power inlets require a licensed electrician." },
      { title: "Insurance and compliance", detail: "If you perform unlicensed AC work and a fire or electrocution occurs, your insurance will not pay out. Your vehicle or property insurance may be voided entirely. Compliance certificates (CCEW in some states) are required for all AC work and must be provided by the licensed electrician who performed the work.", toolLink: { label: "Find a licensed installer", to: "/installer-finder", icon: "ri-map-pin-user-line" } },
      { title: "The safe approach", detail: "Design your full system — DC and AC — using our tools. Install all the DC components yourself. Hire a licensed electrician to: install the AC distribution board, wire the inverter AC output to outlets, install the shore power inlet and RCD, test and certify the installation. This is the only legal and safe path in Australia.", tip: "Get quotes from multiple electricians. Some specialise in caravan and off-grid AC work and understand inverter-chargers, Victron systems, and DC-AC integration." },
    ],
    mistakes: [
      { severity: "danger", icon: "ri-fire-line", title: "Doing your own 240V wiring", short: "Illegal in all Australian states. Fines up to $100,000 and imprisonment in serious cases.", detail: "Every Australian state and territory prohibits unlicensed electrical work on low voltage (240V) circuits. Penalties vary by state but include fines up to $100,000 and up to 2 years imprisonment for work that causes death or serious injury. Beyond the legal risk, unlicensed AC work is genuinely dangerous — incorrect wiring can electrocute occupants or start fires.", fix: "Never touch 240V wiring. Hire a licensed electrician for all AC work. The money you save by not doing it yourself is nothing compared to the cost of a fire, injury, or legal penalty." },
      { severity: "danger", icon: "ri-shield-cross-line", title: "Assuming your vehicle insurance covers DIY AC work", short: "Unlicensed AC work voids vehicle, property, and public liability insurance.", detail: "Insurance policies universally exclude damage caused by illegal or unlicensed work. If a fire starts in your van due to unlicensed AC wiring, your comprehensive vehicle insurance will not pay. If someone is electrocuted, your public liability insurance (if you have it) will not cover you. You are personally liable for all damages.", fix: "Only ever use a licensed electrician for AC work. Obtain a compliance certificate (CCEW or equivalent) and keep it with your vehicle registration and insurance documents." },
      { severity: "warning", icon: "ri-error-warning-line", title: "Not understanding the difference between ELV and LV", short: "12V DC is ELV and legal DIY. 240V AC is LV and requires a license.", detail: "Many builders assume that because they can safely work on 12V DC, they can also work on 240V AC. The risks are completely different. A 12V short circuit might blow a fuse. A 240V fault can kill you instantly. The legal boundary is clear: under 50V AC or 120V DC is ELV. Everything else is LV.", fix: "Treat 240V AC with absolute respect. Never work on it without a license. If you're unsure whether something is ELV or LV, assume it's LV and call an electrician." },
      { severity: "info", icon: "ri-file-list-3-line", title: "Not keeping compliance certificates", short: "You need the certificate to sell, insure, or register a vehicle with AC wiring.", detail: "A Certificate of Compliance for Electrical Work (CCEW) or equivalent is issued by the licensed electrician who performed the work. This certificate is your proof that the work was done legally and to standard. You need it to sell the vehicle, to make an insurance claim, and in some states to register a caravan.", fix: "Always obtain and keep the compliance certificate for all AC work. Store it with your vehicle registration and insurance documents." },
    ],
  },

  // ── 2. UK AC Safety Overview ─────────────────────────────────────────────
  {
    id: "uk-ac-safety",
    category: "ac",
    title: "AC Safety in the UK — Part P and What You Can Legally Do",
    subtitle: "Part P of the Building Regulations controls domestic electrical work in the UK. Understand notifiable vs non-notifiable work before you start.",
    difficulty: "Beginner",
    time: "12 min",
    icon: "ri-shield-check-line",
    color: "text-[#3a5a3a]",
    border: "border-[#3a5a3a]/20",
    bg: "bg-[#3a5a3a]/5",
    tools: ["None — this is a reading guide"],
    materials: ["BS 7671:2018+A2:2022 (IET Wiring Regulations)", "Part P Building Regulations guidance"],
    safetyNote: "In the UK, notifiable electrical work must be performed by a registered electrician or notified to Building Control. DIY AC work can be illegal and dangerous.",
    nextGuideId: "uk-ng-bonding",
    steps: [
      { title: "Understand Part P", detail: "Part P of the Building Regulations applies to electrical work in dwellings (homes, caravans, cabins). It divides work into two categories: notifiable and non-notifiable. Notifiable work includes: installing a new circuit, replacing a consumer unit (distribution board), and work in special locations (bathrooms, kitchens, outdoors). Non-notifiable work includes: replacing accessories (sockets, switches), and minor repairs." },
      { title: "Notifiable work requires a registered electrician", detail: "Notifiable work must either be performed by a registered electrician who can self-certify (NICEIC, ELECSA, NAPIT), or you must notify your local Building Control before starting and pay for inspection. The self-certification route is faster and cheaper. Building Control inspection can take weeks and costs £200–£400.", tip: "Use a NICEIC-registered electrician for notifiable work. They can issue a Building Regulations Compliance Certificate immediately after completion." },
      { title: "What you CAN do yourself", detail: "You can legally: install 12V/24V DC systems, replace existing accessories like-for-like (a socket for a socket), repair existing circuits, and install low-voltage lighting (under 50V). You cannot: install a new AC circuit, replace a consumer unit, install a shore power inlet, or wire an inverter AC output to outlets — all of these are notifiable.", warning: "Even replacing a socket is only non-notifiable if it's like-for-like in the same location. Moving a socket to a new location counts as a new circuit and is notifiable." },
      { title: "Caravans and mobile homes", detail: "Caravans and motorhomes fall under BS 7671 Section 721 (Caravans and Motor Caravans). All AC work in a caravan is considered a special location and is notifiable. This means even replacing a socket in a caravan technically requires a registered electrician or Building Control notification. In practice, minor like-for-like replacements are often tolerated, but any new circuit or distribution board work must be certified.", toolLink: { label: "Find a registered installer", to: "/installer-finder", icon: "ri-map-pin-user-line" } },
      { title: "The safe approach for off-grid builds", detail: "Design your full system using our tools. Install all DC components yourself (battery, MPPT, DC-DC, DC distribution). Hire a NICEIC-registered electrician to: install the AC consumer unit, wire the inverter AC output to outlets, install the shore power inlet and RCD, test and certify to BS 7671. Keep the compliance certificate with your build documents.", tip: "Some NICEIC-registered electricians specialise in off-grid and marine systems. They understand Victron, inverter-chargers, and the unique requirements of mobile installations." },
    ],
    mistakes: [
      { severity: "danger", icon: "ri-fire-line", title: "Installing a new AC circuit without notification", short: "A new AC circuit in a dwelling is notifiable work. Doing it yourself without Building Control approval is a criminal offence.", detail: "Under Part P, installing any new AC circuit (including wiring an inverter to outlets in a van or cabin) is notifiable. If you do this work yourself without notifying Building Control or using a registered electrician, you commit a criminal offence. The local authority can require you to remove the work, and you face fines. More importantly, uninspected AC work is a genuine safety risk.", fix: "Always use a NICEIC-registered electrician for new AC circuits. They self-certify and issue a compliance certificate. If you genuinely want to DIY, notify Building Control before starting and pay for inspection — but this is rarely practical for mobile builds." },
      { severity: "danger", icon: "ri-shield-cross-line", title: "Replacing a consumer unit yourself", short: "Replacing a consumer unit (distribution board) is always notifiable and extremely dangerous.", detail: "A consumer unit replacement involves working on live busbars, selecting correct protective devices (MCBs, RCDs, RCBOs), and ensuring earth bonding is correct. Mistakes can cause fires, electrocution, or failure of protection devices to operate. This is one of the most dangerous DIY electrical tasks and is always notifiable.", fix: "Never replace a consumer unit yourself. This is a job for a registered electrician only. The cost of professional installation is minimal compared to the risk." },
      { severity: "warning", icon: "ri-error-warning-line", title: "Assuming caravan AC work is the same as house work", short: "Caravans are a 'special location' under BS 7671 with additional requirements.", detail: "BS 7671 Section 721 applies specific requirements to caravans and motorhomes: all circuits must be RCD-protected, supplementary bonding is required for all extraneous-conductive-parts, and the installation must be designed for movement and vibration. Standard house wiring practices are not sufficient.", fix: "Always use an electrician who understands BS 7671 Section 721 (Caravans). Not all domestic electricians are familiar with these requirements. Ask specifically about caravan experience." },
      { severity: "info", icon: "ri-file-list-3-line", title: "Not keeping the compliance certificate", short: "You need the certificate to sell, insure, or register a caravan with AC wiring.", detail: "A Building Regulations Compliance Certificate or Minor Works Certificate is issued by the registered electrician who performed the work. This certificate proves the work was done to BS 7671 standard and is legally compliant. You need it to sell the vehicle, to make an insurance claim, and for warranty purposes.", fix: "Always obtain and keep the compliance certificate. Store it with your vehicle documents. If you sell the vehicle, transfer the certificate to the new owner." },
    ],
  },

  // ── 3. AU NG Bonding Deep Dive ─────────────────────────────────────────────
  {
    id: "au-ng-bonding",
    category: "ac",
    title: "Neutral-to-Ground Bonding in Australia — A Decision Tree",
    subtitle: "When, where, and how to bond neutral to earth in Australian off-grid systems. Getting this wrong is lethal.",
    difficulty: "Advanced",
    time: "20 min",
    icon: "ri-git-branch-line",
    color: "text-[#b84020]",
    border: "border-[#b84020]/20",
    bg: "bg-[#b84020]/5",
    tools: ["Multimeter", "Continuity tester", "Torque wrench"],
    materials: ["Earth bonding conductor (green/yellow)", "Earth stake or chassis bonding point", "Victron inverter with ground relay"],
    safetyNote: "⚠️ This guide is for educational purposes only. All AC bonding work must be performed by a licensed electrician. Incorrect bonding can cause electrocution.",
    nextGuideId: "au-rcd-selection",
    steps: [
      { title: "Understand why bonding matters", detail: "In a 240V AC system, the neutral conductor is connected to earth (ground) at one point — the 'neutral-to-ground bond' or MEN (Multiple Earthed Neutral) connection. This ensures that if a live wire touches an earthed metal case, the fault current flows to earth and trips the circuit breaker or RCD. Without this bond, a faulted case remains live and electrocutes anyone who touches it.", warning: "This is the most dangerous concept in AC wiring. A missing or incorrect bond means metal cases can become live without tripping any protection." },
      { title: "Inverter-only systems (no shore power)", detail: "When running purely from an inverter with no shore power connection, the inverter must create the neutral-to-ground bond. Most quality inverters (Victron, REDARC) have an internal ground relay that creates this bond automatically when running in inverter mode. The bond is removed when shore power is connected (to avoid creating a second bond, which causes circulating currents).", tip: "Check your inverter manual for 'ground relay' or 'neutral bonding relay'. Victron MultiPlus units have this built-in and configurable via VEConfigure." },
      { title: "Shore power connected systems", detail: "When connected to shore power (caravan park, house socket), the neutral-to-ground bond already exists in the park's or house's distribution board. Your system must NOT create a second bond. A second bond creates a parallel path for neutral current through the earth conductor, which can cause: RCD nuisance tripping, corrosion of metal parts due to stray current, and fire risk from overheated earth conductors.", warning: "A double bond (two neutral-to-ground connections) is one of the most common and dangerous mistakes in caravan AC systems." },
      { title: "Generator-powered systems", detail: "Portable generators typically do NOT have a neutral-to-ground bond from the factory. This means the neutral 'floats' and is not referenced to earth. For off-grid use with an inverter-charger, the inverter should create the bond. If using a generator directly (without an inverter), you may need to add a bonding plug or have the generator modified by an electrician to include a neutral-to-ground bond.", tip: "Some generators have a 'neutral bonding' switch. If yours doesn't, consult an electrician about adding a bonding plug or internal bond. Never modify a generator yourself." },
      { title: "Isolation transformer systems", detail: "An isolation transformer creates a completely isolated AC output with no reference to earth. This is the safest configuration for marine and some off-grid systems because there's no path for fault current to flow through a person to earth. However, it also means standard RCDs won't work (they need an earth reference). Special marine RCDs or double-pole MCBs are required.", toolLink: { label: "Ask about bonding in Community", to: "/community", icon: "ri-question-answer-line" } },
      { title: "Testing the bond", detail: "A licensed electrician should verify the neutral-to-ground bond with: continuity testing (neutral to earth should read near 0Ω at the bond point), insulation resistance testing (live to earth should read >1MΩ), and RCD functionality testing (trip time <30ms at 5× rated current).", tip: "Never attempt these tests yourself. They require specialised equipment and training. Include them in your electrician's scope of work." },
    ],
    mistakes: [
      { severity: "danger", icon: "ri-fire-line", title: "No neutral-to-ground bond in an inverter-only system", short: "Without the bond, a faulted appliance case becomes live and won't trip any protection.", detail: "In an inverter-only system with no shore power, if the inverter doesn't create a neutral-to-ground bond, the entire AC system 'floats' with no earth reference. If a live wire touches the metal case of an appliance, the case becomes live at 240V. Because there's no path to earth, the RCD won't trip (it needs an earth reference to detect imbalance), and the circuit breaker won't trip (there's no fault current). Anyone touching the case receives a lethal shock.", fix: "Ensure your inverter has a ground relay that creates the neutral-to-ground bond in inverter mode. Verify this with a licensed electrician. Victron MultiPlus units have this feature — make sure it's enabled in VEConfigure." },
      { severity: "danger", icon: "ri-shield-cross-line", title: "Double bond — inverter bond + shore power bond", short: "Two neutral-to-ground bonds create a parallel path for neutral current through earth, causing RCD tripping and fire risk.", detail: "When shore power is connected, the park's distribution board already has a neutral-to-ground bond. If your inverter also maintains its bond, neutral current splits between the neutral conductor and the earth conductor. This creates: 1) RCD nuisance tripping because the RCD sees current leaving via neutral but some returning via earth, 2) stray current corrosion of metal parts, 3) overheating of the earth conductor, which is not sized to carry continuous neutral current. In extreme cases, the earth conductor can overheat and start a fire.", fix: "Use an inverter with an automatic ground relay that removes the bond when shore power is detected. Victron MultiPlus does this automatically. Verify with your electrician that the bond is removed in shore power mode." },
      { severity: "warning", icon: "ri-error-warning-line", title: "Bonding to the vehicle chassis instead of a dedicated earth", short: "Vehicle chassis bonding is unreliable due to paint, rust, and vibration.", detail: "Some builders bond the AC earth to the vehicle chassis, assuming the chassis is a good earth. In practice, vehicle chassis are painted, rusted, and subject to vibration that loosens connections. A high-resistance earth bond means fault current can't flow properly, so protection devices don't trip. The result is the same as no bond at all — live metal cases that don't trip the RCD.", fix: "Use a dedicated earth bonding conductor (green/yellow) with proper crimped lugs, bonded to a clean metal surface or a dedicated earth stake. Never rely on the vehicle chassis as your sole earth." },
      { severity: "info", icon: "ri-tools-line", title: "Not verifying bond status after any electrical work", short: "Any work on the AC system can accidentally break the bond.", detail: "If an electrician works on your system and disconnects the earth conductor for access, they might not reconnect it properly. Or if you add a new AC outlet and disturb existing wiring, the bond could be compromised. The bond is invisible — you can't see if it's working.", fix: "After any electrical work, have a licensed electrician verify the neutral-to-ground bond with a continuity tester. Include this in the scope of work for any AC modification." },
    ],
  },

  // ── 4. UK NG Bonding Deep Dive ───────────────────────────────────────────
  {
    id: "uk-ng-bonding",
    category: "ac",
    title: "Earthing and Bonding in the UK — A Decision Tree",
    subtitle: "When, where, and how to earth and bond in UK off-grid systems. BS 7671 requirements for caravans, cabins, and inverter systems.",
    difficulty: "Advanced",
    time: "20 min",
    icon: "ri-git-branch-line",
    color: "text-[#3a5a3a]",
    border: "border-[#3a5a3a]/20",
    bg: "bg-[#3a5a3a]/5",
    tools: ["Multimeter", "Continuity tester", "Torque wrench"],
    materials: ["Earthing conductor (green/yellow)", "Earth electrode or chassis bonding point", "Victron inverter with ground relay"],
    safetyNote: "⚠️ This guide is for educational purposes only. All AC earthing and bonding work must be performed by a registered electrician. Incorrect bonding can cause electrocution.",
    nextGuideId: "uk-rcd-selection",
    steps: [
      { title: "Understand UK terminology: earthing vs bonding", detail: "In the UK, 'earthing' means connecting the electrical system to the general mass of earth (via an earth electrode or supply earth). 'Bonding' means connecting extraneous-conductive-parts (metal pipes, chassis) to the main earthing terminal to ensure they can't become live. In a caravan or off-grid system, you need both: a system earth (from the inverter or shore supply) and supplementary bonding of all metal parts." },
      { title: "Inverter-only systems (no shore power)", detail: "When running purely from an inverter, the inverter must create the system earth. Victron MultiPlus units have an internal ground relay that connects neutral to earth when in inverter mode. This creates the reference point the RCD needs to function. Without this bond, the RCD cannot detect earth faults and will not trip.", tip: "In VEConfigure, set the ground relay to 'Enabled'. This is the default on most Victron units but verify with your electrician." },
      { title: "Shore power (hookup) connected systems", detail: "When connected to a campsite hookup, the supply already has an earth connection at the site's distribution board. Your caravan must connect to this earth via the hookup cable. Your inverter must remove its internal neutral-to-earth bond when shore power is present. A second bond creates the same problems as in Australia: RCD nuisance tripping, stray currents, and fire risk.", warning: "The hookup cable's earth pin (pin 1 on a blue 16A CEE connector) must be properly connected through to your caravan's main earthing terminal. Never use a hookup cable with a missing or modified earth pin." },
      { title: "Generator-powered systems", detail: "UK portable generators typically do not have a neutral-to-earth bond from the factory. For safe operation with an inverter-charger, the inverter should provide the bond. If using a generator to power loads directly (without an inverter-charger), the generator must be modified by a registered electrician to include a system earth and neutral bond. Never modify a generator yourself.", tip: "Some Honda and Hyundai generators have an optional 'neutral bonding' kit. If you use a generator regularly, ask your electrician about installing one." },
      { title: "Supplementary bonding in caravans", detail: "BS 7671 Section 721 requires supplementary bonding in caravans: all extraneous-conductive-parts (gas pipes, water pipes, chassis) must be bonded to the main earthing terminal with a 4mm² green/yellow conductor. This ensures that even if an earth fault occurs, all metal parts rise to the same potential and there's no voltage difference to shock you.", toolLink: { label: "Ask about UK bonding in Community", to: "/community", icon: "ri-question-answer-line" } },
      { title: "Testing and verification", detail: "A registered electrician must verify: earth electrode resistance (<200Ω for TT systems, or supply earth continuity for TN systems), continuity of protective conductors (<0.05Ω + R1+R2), insulation resistance (>1MΩ), and RCD functionality (trip time <300ms at rated current, <40ms at 5× rated current). These tests require specialist equipment and training.", tip: "Press the test button monthly yourself. If it doesn't trip immediately, call an electrician to replace the RCD. Annual testing by a registered electrician is recommended." },
    ],
    mistakes: [
      { severity: "danger", icon: "ri-fire-line", title: "No neutral-to-ground bond in an inverter-only system", short: "Without the bond, a faulted appliance case becomes live and won't trip any protection.", detail: "In a UK inverter-only system, if the inverter doesn't create a neutral-to-earth bond, the entire AC system 'floats' with no earth reference. If a live wire touches the metal case of an appliance, the case becomes live at 240V. Because there's no path to earth, the RCD won't trip (it needs an earth reference to detect imbalance), and the MCB won't trip (there's no fault current path). The result is a lethal shock hazard.", fix: "Ensure your inverter has an automatic ground relay that creates the neutral-to-earth bond in inverter mode. Victron MultiPlus units have this — verify it's enabled. Have a registered electrician test and confirm." },
      { severity: "danger", icon: "ri-shield-cross-line", title: "Double earth — inverter earth + shore power earth", short: "Two neutral-to-earth connections create circulating currents, RCD tripping, and fire risk.", detail: "When connected to a campsite hookup, the site's supply already has a neutral-to-earth connection. If your inverter maintains its internal bond, neutral current splits between the neutral wire and the earth wire. This causes: 1) RCD nuisance tripping (the RCD sees some current returning via earth, not neutral), 2) corrosion of metal parts from stray DC currents, 3) potential overheating of the earth conductor. In extreme cases, the earth conductor can overheat and ignite surrounding material.", fix: "Use an inverter with an automatic ground relay that removes the bond when shore power is detected. Victron MultiPlus does this automatically. Have your electrician verify the bond is removed in shore power mode." },
      { severity: "warning", icon: "ri-error-warning-line", title: "Missing supplementary bonding in caravans", short: "BS 7671 Section 721 requires all metal parts to be bonded. Missing bonding creates shock risk between touchable metal parts.", detail: "In a caravan, you can touch the gas pipe, the water pipe, and the chassis all at once. If one of these becomes live due to a fault but the others are not bonded, there's a voltage difference between them. Current flows through your body from the live part to the earthed part. Supplementary bonding connects all metal parts together so they rise to the same potential — even if that potential is fault voltage, there's no difference to drive current through you.", fix: "Ensure your electrician installs supplementary bonding to all extraneous-conductive-parts: gas pipes, water pipes, chassis, and any other accessible metalwork. Use 4mm² green/yellow bonding conductors with proper clamps." },
      { severity: "info", icon: "ri-tools-line", title: "Not testing earth electrode resistance", short: "A high-resistance earth electrode means fault current can't flow, so protection doesn't operate.", detail: "For TT systems (where you have your own earth electrode rather than a supply earth), the earth electrode resistance must be low enough to allow sufficient fault current to flow. If the resistance is too high, fault current is too small to trip the MCB or RCD. The case remains live indefinitely.", fix: "Have your electrician measure earth electrode resistance. For a 30mA RCD, the earth resistance should be under 200Ω. For lower-rated RCDs or higher supply voltages, the requirement is stricter. This test requires specialist equipment." },
    ],
  },

  // ── 5. Victron MultiPlus VEConfigure — AU ─────────────────────────────────
  {
    id: "au-victron-config",
    category: "ac",
    title: "Victron MultiPlus VEConfigure — Australia Settings",
    subtitle: "The exact VEConfigure settings for Australian 240V/50Hz systems. Wrong grid code or voltage settings can damage appliances or void warranty.",
    difficulty: "Intermediate",
    time: "15 min",
    icon: "ri-settings-3-line",
    color: "text-[#b84020]",
    border: "border-[#b84020]/20",
    bg: "bg-[#b84020]/5",
    tools: ["Windows PC with VEConfigure3", "MK3-USB interface cable", "VictronConnect app (for firmware updates)"],
    materials: ["Victron MultiPlus or Quattro inverter/charger", "VE.Bus firmware 4.30 or later"],
    safetyNote: "Install the fuse LAST — after all cables are connected.",
    nextGuideId: "au-shore-power",
    steps: [
      { title: "Connect and read the configuration", detail: "Connect the MK3-USB cable between your PC and the MultiPlus VE.Bus port. Open VEConfigure3 and click 'Read from device'. Save the current configuration as a backup before making any changes.", tip: "Always save a backup of the factory configuration before modifying settings. If something goes wrong, you can restore the original settings." },
      { title: "Set the grid code to 'Australia'", detail: "In the 'Grid' tab, set the Grid Code to 'Australia'. This configures the MultiPlus for Australian grid standards: 240V nominal, 50Hz, with the correct voltage and frequency windows for pass-through and charging. Using the wrong grid code (e.g., 'Europe' or 'Generic') can cause the MultiPlus to reject shore power or operate outside Australian standards.", warning: "The 'Generic' grid code has wider voltage and frequency windows. Using it in Australia means your MultiPlus may accept poor-quality shore power that could damage your appliances." },
      { title: "Verify AC voltage and frequency settings", detail: "In the 'Inverter' tab, verify: AC voltage = 240V, Frequency = 50Hz, AC input current limit = appropriate for your shore power inlet (typically 10A for standard socket, 15A or 32A for caravan inlet). The AC input current limit prevents overloading the shore power supply.", tip: "If you have a 15A caravan inlet, set the input current limit to 15A. If you have a 32A inlet, set it to 32A. Never set it higher than the inlet or cable rating." },
      { title: "Configure the ground relay", detail: "In the 'Inverter' tab, set 'Ground relay' to 'Enabled'. This creates the neutral-to-ground bond when the MultiPlus is in inverter mode and removes it when shore power is present. This is critical for safe RCD operation and compliance with AS/NZS 3000.", warning: "If the ground relay is disabled, your inverter output has no earth reference. RCDs won't work, and metal appliance cases can become live." },
      { title: "Set battery charging parameters", detail: "In the 'Charger' tab, set the charge profile for your battery chemistry. For LiFePO4: Absorption voltage = 14.2V (for 12V system, scale for 24V), Float voltage = 13.5V, Storage voltage = 13.2V. Enable 'Adaptive' charging and set the battery type to 'LiFePO4' if available. For AGM: use the manufacturer's recommended absorption voltage (typically 14.4–14.8V).", toolLink: { label: "Check battery specs in Buyer's Guide", to: "/buyers-guide", icon: "ri-price-tag-3-line" } },
      { title: "Write and verify", detail: "Click 'Write to device' and wait for the upload to complete. Disconnect the MK3-USB cable. Power cycle the MultiPlus (turn off DC power, wait 30 seconds, turn on). Verify the AC output voltage with a multimeter — it should read 240V ±5%. Test the ground relay by checking continuity between neutral and earth in inverter mode (should be near 0Ω) and in shore power mode (should be open circuit).", tip: "The ground relay test requires a multimeter and knowledge of safe testing procedures. Have your electrician perform this test." },
    ],
    mistakes: [
      { severity: "danger", icon: "ri-fire-line", title: "Using the wrong grid code", short: "Using 'Generic' or 'Europe' grid code in Australia means incorrect voltage/frequency windows and potential appliance damage.", detail: "Each grid code defines the acceptable voltage and frequency ranges for AC input and output. The 'Australia' code is set for 240V ±10% and 50Hz ±2%. The 'Europe' code is for 230V (which is close but not identical). The 'Generic' code has very wide windows that may allow the MultiPlus to pass through poor-quality power that could damage sensitive electronics like laptops, TVs, and battery chargers.", fix: "Always set the grid code to 'Australia' for Australian installations. Verify the setting with your electrician. If you're travelling internationally, create separate configuration files for each country's grid code." },
      { severity: "danger", icon: "ri-shield-cross-line", title: "Disabling the ground relay", short: "A disabled ground relay means no neutral-to-earth bond in inverter mode — RCDs won't work.", detail: "The ground relay is not optional — it's a safety-critical feature. When disabled, the MultiPlus output has no earth reference in inverter mode. If a live wire touches an earthed appliance case, the case becomes live at 240V. The RCD cannot detect the fault (no current imbalance without an earth reference), and the MCB won't trip (no fault current path). This is a lethal configuration.", fix: "Always enable the ground relay. Verify with a licensed electrician that the relay is functioning correctly — test continuity between neutral and earth in inverter mode." },
      { severity: "warning", icon: "ri-settings-3-line", title: "Wrong battery charge voltage for LiFePO4", short: "AGM charge settings on a LiFePO4 battery will overcharge and potentially damage cells.", detail: "LiFePO4 batteries require an absorption voltage of 14.2–14.6V (for 12V systems). AGM settings are typically 14.4–14.8V. While this seems close, sustained overvoltage on LiFePO4 cells causes electrolyte decomposition, cell swelling, and reduced cycle life. In extreme cases, overcharging can trigger thermal runaway.", fix: "Set the exact absorption and float voltages from your battery manufacturer's datasheet. For LiFePO4: absorption 14.2V, float 13.5V (or disable float if the BMS handles it). Never use default AGM settings on lithium batteries." },
      { severity: "warning", icon: "ri-ruler-line", title: "Input current limit higher than shore power rating", short: "A 32A input limit on a 10A shore socket will trip the site's breaker or overload the cable.", detail: "The AC input current limit tells the MultiPlus how much current it can draw from shore power. If you set it to 32A but plug into a standard 10A socket, the MultiPlus will try to draw up to 32A — tripping the site's circuit breaker. Worse, if you use a dodgy adapter to connect a 32A inlet to a 10A socket, the socket and cable can overheat and catch fire.", fix: "Set the input current limit to match your shore power inlet rating: 10A for standard sockets, 15A for caravan inlets, 32A for heavy-duty inlets. Use a current limit selector switch if you connect to different supplies." },
      { severity: "info", icon: "ri-tools-line", title: "Not saving a backup before making changes", short: "A bad configuration can leave your system non-functional until you restore the backup.", detail: "VEConfigure allows you to change dozens of parameters. A single wrong setting — like setting the AC voltage to 120V instead of 240V — can make your system output the wrong voltage and damage all connected appliances. Without a backup, you may not remember what the original settings were.", fix: "Always save the current configuration to a file before making any changes. Label the file with date and description. Store it with your build documents." },
    ],
  },

  // ── 6. Victron MultiPlus VEConfigure — UK ──────────────────────────────────
  {
    id: "uk-victron-config",
    category: "ac",
    title: "Victron MultiPlus VEConfigure — UK Settings",
    subtitle: "The exact VEConfigure settings for UK 230V/50Hz systems. BS 7671 compliance starts with correct inverter configuration.",
    difficulty: "Intermediate",
    time: "15 min",
    icon: "ri-settings-3-line",
    color: "text-[#3a5a3a]",
    border: "border-[#3a5a3a]/20",
    bg: "bg-[#3a5a3a]/5",
    tools: ["Windows PC with VEConfigure3", "MK3-USB interface cable", "VictronConnect app"],
    materials: ["Victron MultiPlus or Quattro inverter/charger", "VE.Bus firmware 4.30 or later"],
    safetyNote: "Changing VEConfigure settings affects AC output. Disconnect sensitive loads before making changes. A registered electrician should verify all AC settings.",
    nextGuideId: "uk-shore-power",
    steps: [
      { title: "Connect and read the configuration", detail: "Connect the MK3-USB cable between your PC and the MultiPlus VE.Bus port. Open VEConfigure3 and click 'Read from device'. Save the current configuration as a backup before making any changes.", tip: "Always save a backup of the factory configuration. Label the file with date and description. Store it with your build documents." },
      { title: "Set the grid code to 'UK'", detail: "In the 'Grid' tab, set the Grid Code to 'UK'. This configures the MultiPlus for UK grid standards: 230V nominal (was 240V historically, now harmonised to 230V +10%/-6%), 50Hz, with correct voltage and frequency windows. Using 'Europe' or 'Generic' may result in incorrect settings for UK compliance.", warning: "The UK grid code accounts for the UK's specific voltage tolerance (+10%/-6% = 253V/216V). The 'Generic' code has wider windows that may not protect sensitive equipment." },
      { title: "Verify AC voltage and frequency", detail: "In the 'Inverter' tab, verify: AC voltage = 230V, Frequency = 50Hz, AC input current limit = appropriate for your hookup inlet (typically 16A for UK caravan hookup). The UK nominal voltage is 230V (not 240V), though in practice most sites still supply around 240V.", tip: "UK caravan sites typically provide 16A via a blue CEE (IEC 60309) socket. Set your input current limit to 16A. Some sites have 10A supplies — use a lower limit if needed." },
      { title: "Configure the ground relay", detail: "In the 'Inverter' tab, set 'Ground relay' to 'Enabled'. This creates the neutral-to-earth bond in inverter mode and removes it when shore power is present. This is essential for RCD operation and BS 7671 compliance. Without this bond, the RCD cannot detect earth faults.", warning: "A disabled ground relay means no neutral-to-earth bond in inverter mode. This is a lethal configuration — metal cases can become live without tripping any protection." },
      { title: "Set battery charging for UK conditions", detail: "In the 'Charger' tab, set the charge profile for your battery chemistry. For LiFePO4: Absorption = 14.2V (12V system), Float = 13.5V, Storage = 13.2V. Enable 'Adaptive' charging. For AGM: use manufacturer's recommended voltage (typically 14.4–14.8V). UK temperatures are generally moderate, but if operating in Scotland or high altitudes, consider temperature compensation.", toolLink: { label: "Check battery specs in Buyer's Guide", to: "/buyers-guide", icon: "ri-price-tag-3-line" } },
      { title: "Write, verify, and test", detail: "Click 'Write to device'. Power cycle the MultiPlus. Verify AC output with a multimeter (should read 230V ±10%). Test the ground relay function: in inverter mode, neutral-to-earth continuity should be near 0Ω. In shore power mode, it should be open circuit. Have a registered electrician perform and document these tests.", tip: "The ground relay test requires safe testing procedures. Never attempt this yourself. Include it in your electrician's commissioning scope." },
    ],
    mistakes: [
      { severity: "danger", icon: "ri-fire-line", title: "Using 'Europe' grid code instead of 'UK'", short: "The UK has specific voltage tolerances. Using the wrong code may not protect your equipment properly.", detail: "The UK grid code is specifically configured for UK supply characteristics: 230V nominal with +10%/-6% tolerance (216V to 253V). The 'Europe' code may have different tolerances that don't match UK Distribution Network Operator (DNO) standards. While the difference seems small, it can affect how the MultiPlus responds to voltage sags and swells — potentially causing unnecessary switching to inverter mode or accepting poor-quality power.", fix: "Always select 'UK' as the grid code for UK installations. If you travel to Europe, create a separate configuration file with the 'Europe' grid code." },
      { severity: "danger", icon: "ri-shield-cross-line", title: "Ground relay disabled", short: "No neutral-to-earth bond means RCDs cannot operate and metal cases can become live.", detail: "The ground relay is mandatory for safe operation. When disabled, the MultiPlus output floats with no earth reference. In a fault condition (live wire touching an earthed case), the case becomes live at 230V. The RCD cannot detect this because it needs an earth reference to measure current imbalance. The MCB won't trip because there's no fault current path. This is a lethal configuration.", fix: "Always enable the ground relay. Have a registered electrician verify it's working with a continuity test in both inverter and shore power modes." },
      { severity: "warning", icon: "ri-settings-3-line", title: "Assuming caravan AC work is the same as house work", short: "Caravans are a 'special location' under BS 7671 with additional requirements.", detail: "BS 7671 Section 721 applies specific requirements to caravans and motorhomes: all circuits must be RCD-protected, supplementary bonding is required for all extraneous-conductive-parts, and the installation must be designed for movement and vibration. Standard house wiring practices are not sufficient.", fix: "Always use an electrician who understands BS 7671 Section 721 (Caravans). Not all domestic electricians are familiar with these requirements. Ask specifically about caravan experience." },
      { severity: "info", icon: "ri-file-list-3-line", title: "Not keeping the configuration details", short: "You need the configuration details for warranty, insurance, and future modifications.", detail: "Victron warranties may require proof of correct configuration. Insurance claims after an electrical incident will investigate whether the system was configured correctly. Future modifications (adding panels, changing batteries) require knowing the current settings.", fix: "Save the VEConfigure file with a clear name (e.g., 'MultiPlus-UK-230V-16A-2026-01-15.vcf'). Store it with your build documents. Include a printed summary of key settings in your build folder." },
    ],
  },

  // ── 7. AU RCD/RCBO Selection ─────────────────────────────────────────────
  {
    id: "au-rcd-selection",
    category: "ac",
    title: "RCD and RCBO Selection for Australian Off-Grid Systems",
    subtitle: "Type AC, Type A, Type F, or Type B? 30mA or 10mA? Learn which RCD your build needs and why.",
    difficulty: "Intermediate",
    time: "15 min",
    icon: "ri-shield-check-line",
    color: "text-[#b84020]",
    border: "border-[#b84020]/20",
    bg: "bg-[#b84020]/5",
    tools: ["RCD tester (licensed electrician equipment)", "Multimeter"],
    materials: ["RCD or RCBO (correct type and rating)", "Circuit breaker (if using separate RCD)", "DIN rail enclosure"],
    safetyNote: "RCD selection and installation must be performed by a licensed electrician. Incorrect RCD type or rating provides no protection.",
    nextGuideId: "au-shore-power",
    steps: [
      { title: "Understand RCD types", detail: "Type AC: detects AC fault currents only. Suitable for resistive loads (heaters, incandescent lights). Type A: detects AC and pulsating DC fault currents. Required for modern appliances with electronic speed controls (washing machines, heat pumps, power tools). Type F: detects AC, pulsating DC, and high-frequency fault currents. For inverter-driven appliances. Type B: detects AC, DC, and high-frequency fault currents. Required for EV charging and some medical equipment.", tip: "For off-grid systems with inverter output, Type A is the minimum. Type F provides better protection for inverter-driven loads. Type B only for EV charging. Never use Type AC for modern builds." },
      { title: "Select the trip rating", detail: "30mA: standard for general protection. Trips within 300ms at rated current, 40ms at 5× rated current. 10mA: higher sensitivity for portable or outdoor use. Required for some caravan applications under AS/NZS 3001. 300mA: fire protection only (not personal protection). Used for fixed installations where 30mA would nuisance-trip.", warning: "A 300mA RCD does NOT protect against electrocution. It only prevents fires from high-resistance faults. Always use 30mA for personal protection." },
      { title: "RCD vs RCBO", detail: "RCD: protects multiple circuits, trips all circuits when any one has a fault. Cheaper but less convenient. RCBO: combines RCD and MCB in one device. Protects a single circuit, trips only that circuit. More expensive but isolates faults without shutting down the whole system. For off-grid systems, RCBOs are strongly recommended — a fault in one outlet doesn't kill your entire AC supply.", tip: "For a van or caravan with 2–3 AC circuits, use individual RCBOs. The cost difference is small compared to the convenience and safety of circuit isolation." },
      { title: "Inverter-specific considerations", detail: "Inverter output is not the same as grid power. Some inverters produce a modified sine wave or have high-frequency components that can cause Type AC RCDs to nuisance-trip. For inverter-driven systems, use Type A or Type F RCDs/RCBOs. Victron MultiPlus produces a pure sine wave and works well with Type A RCBOs.", toolLink: { label: "Ask about RCD selection in Community", to: "/community", icon: "ri-question-answer-line" } },
      { title: "Testing requirements", detail: "RCDs must be tested monthly using the test button. A licensed electrician must test with an RCD tester annually: trip time at rated current (<300ms), trip time at 5× rated current (<40ms), and trip current (should be between 50% and 100% of rated current). Record all test results.", tip: "Press the test button monthly. If the RCD doesn't trip immediately, replace it. RCDs can fail silently — the test button is your only way to know it's working." },
    ],
    mistakes: [
      { severity: "danger", icon: "ri-fire-line", title: "Using Type AC RCD with inverter-driven loads", short: "Type AC cannot detect DC fault currents from inverter-driven appliances. It may not trip in a fault.", detail: "Modern appliances with variable speed drives (heat pumps, washing machines, power tools) produce pulsating DC fault currents. Type AC RCDs are designed for pure AC faults and may not detect these DC components. In a fault, the Type AC RCD may not trip, leaving the fault current flowing and the appliance case live.", fix: "Use Type A RCDs as the minimum for all off-grid systems. Type F is better if you have many inverter-driven appliances. Type B only for EV charging. Never use Type AC for modern builds." },
      { severity: "danger", icon: "ri-shield-cross-line", title: "Using a 300mA RCD for personal protection", short: "300mA RCDs protect against fire, not electrocution. 30mA is required for personal protection.", detail: "A 300mA RCD will not trip until the fault current exceeds 300mA — by which time someone touching the faulted equipment may already be dead. 300mA RCDs are for fire protection in fixed installations only. For personal protection, use 30mA RCDs or RCBOs.", fix: "Always use 30mA RCDs or RCBOs for all circuits in off-grid systems. Only use 300mA for fire protection in specific fixed installations where a licensed electrician has determined 30mA is not suitable." },
      { severity: "warning", icon: "ri-error-warning-line", title: "Not testing the RCD monthly", short: "RCDs can fail silently. The test button is the only way to know it's working.", detail: "RCDs contain mechanical components that can seize or corrode over time. An RCD that hasn't been tested for months may fail to trip when needed. The test button simulates a fault current and verifies the mechanism operates. If the RCD doesn't trip when you press the test button, it has failed and must be replaced immediately.", fix: "Press the test button on every RCD monthly. Mark the test date on a label near the distribution board. Replace any RCD that fails to trip. Have a licensed electrician perform annual RCD tester verification." },
      { severity: "info", icon: "ri-tools-line", title: "Using a single RCD for all circuits instead of RCBOs", short: "A single RCD trips everything when one circuit faults. RCBOs isolate only the faulted circuit.", detail: "A single RCD protecting multiple circuits is cheaper but inconvenient. If the kettle develops a fault, the RCD trips and you lose power to all outlets, lights, and appliances. In an off-grid system where power is already limited, losing all AC because of one faulty device is frustrating. RCBOs cost more but isolate only the faulted circuit.", fix: "Use individual RCBOs for each AC circuit in your off-grid system. The extra cost is worth the convenience and safety of circuit isolation." },
    ],
  },

  // ── 8. UK RCD/RCBO Selection ───────────────────────────────────────────────
  {
    id: "uk-rcd-selection",
    category: "ac",
    title: "RCD and RCBO Selection for UK Off-Grid Systems",
    subtitle: "BS 7671 requirements for RCD types, ratings, and testing in caravans, cabins, and inverter systems.",
    difficulty: "Intermediate",
    time: "15 min",
    icon: "ri-shield-check-line",
    color: "text-[#3a5a3a]",
    border: "border-[#3a5a3a]/20",
    bg: "bg-[#3a5a3a]/5",
    tools: ["RCD tester (registered electrician equipment)", "Multimeter"],
    materials: ["RCD or RCBO (correct type and rating)", "MCB (if using separate RCD)", "Consumer unit or enclosure"],
    safetyNote: "RCD selection and installation must be performed by a registered electrician. Incorrect RCD type or rating provides no protection.",
    nextGuideId: "uk-shore-power",
    steps: [
      { title: "Understand UK RCD terminology", detail: "In the UK, RCD types follow BS EN 61008/61009: Type AC (AC faults only), Type A (AC + pulsating DC), Type F (AC + pulsating DC + high frequency), Type B (all fault currents including smooth DC). For off-grid systems with inverter output, Type A is the minimum. Type F is recommended for systems with many inverter-driven appliances.", warning: "BS 7671 Section 721 (Caravans) mandates 30mA RCD protection for all final circuits. No exceptions." },
      { title: "Select the trip rating", detail: "30mA: standard for socket outlet circuits and personal protection. Must trip within 300ms at rated current, 40ms at 5× rated current. 10mA: higher sensitivity for portable outdoor equipment. 300mA: fire protection only for fixed installations where 30mA would nuisance-trip.", warning: "A 300mA RCD does NOT protect against electrocution. It only prevents fires from high-resistance faults. Always use 30mA for personal protection." },
      { title: "RCD vs RCBO in UK systems", detail: "RCD: protects multiple circuits from a single device. Cheaper but trips all circuits on any fault. RCBO: combines RCD and MCB. Protects individual circuits, isolating only the faulted circuit. BS 7671 allows both, but RCBOs are strongly recommended for off-grid systems where losing all AC due to one faulty device is a significant inconvenience.", tip: "For a caravan with 2–3 AC circuits, use individual RCBOs in a small consumer unit. This provides both overcurrent and earth fault protection per circuit." },
      { title: "Inverter-specific requirements", detail: "Inverter output can have characteristics different from grid supply. Some inverters produce high-frequency components that can cause Type AC RCDs to nuisance-trip. Victron MultiPlus produces a pure sine wave and is compatible with Type A RCBOs. If using a generator to power loads directly (without an inverter-charger), the generator must be modified by a registered electrician to include a system earth and neutral bond. Never modify a generator yourself.", tip: "Some Honda and Hyundai generators have an optional 'neutral bonding' switch. If you use a generator regularly, ask your electrician about installing one." },
      { title: "Testing and certification", detail: "BS 7671 requires RCD testing during installation and periodically thereafter. A registered electrician must test: trip time at rated current (<300ms for general, <40ms for 5×), trip current (between 50% and 100% of rated), and functionality of the test button. For caravans, these tests are required at every installation and after any modification. Record results on a Minor Works Certificate or Electrical Installation Certificate.", tip: "Press the test button monthly yourself. If it doesn't trip immediately, call an electrician to replace the RCD. Annual testing by a registered electrician is recommended." },
    ],
    mistakes: [
      { severity: "danger", icon: "ri-fire-line", title: "Using Type AC RCD with modern appliances", short: "Type AC cannot detect DC fault currents from inverter-driven or electronic appliances. It may not trip.", detail: "Modern appliances with electronic controls, variable speed drives, and switch-mode power supplies can produce pulsating DC fault currents. Type AC RCDs are designed for pure AC sinusoidal faults and may not respond to these DC components. In a fault, the RCD may not trip, leaving the fault current flowing and the appliance case live at 230V.", fix: "Use Type A RCDs or RCBOs as the minimum for all UK off-grid systems. Type F is better for systems with many inverter-driven loads. Never use Type AC for modern builds." },
      { severity: "danger", icon: "ri-shield-cross-line", title: "No RCD protection in a caravan", short: "BS 7671 Section 721 requires RCD protection for ALL final circuits in caravans. No RCD = non-compliant and lethal.", detail: "BS 7671 Section 721.411.1 requires that all final circuits in caravans and motor caravans be protected by an RCD with a rated residual operating current not exceeding 30mA. This is not optional — it's a mandatory requirement. A caravan without RCD protection is non-compliant, uninsurable, and presents a lethal shock hazard.", fix: "Ensure a registered electrician installs 30mA RCD or RCBO protection on every AC circuit in your caravan. Obtain a Minor Works Certificate or Electrical Installation Certificate confirming compliance." },
      { severity: "warning", icon: "ri-error-warning-line", title: "Not testing the RCD monthly", short: "RCDs can fail without warning. The test button is the only regular verification.", detail: "RCD mechanisms can seize due to dust, corrosion, or lack of use. An RCD that hasn't been tested may fail to operate when needed. The test button applies a simulated fault current and verifies the trip mechanism. If the RCD doesn't trip when tested, it has failed and must be replaced.", fix: "Press the test button on every RCD monthly. Mark the test date on a label. Replace any RCD that fails to trip. Have a registered electrician perform annual RCD tester verification and record results." },
      { severity: "info", icon: "ri-tools-line", title: "Using a single RCD for all circuits", short: "One RCD means one fault kills all AC power. RCBOs isolate only the faulted circuit.", detail: "While a single 30mA RCD protecting multiple circuits meets the minimum BS 7671 requirement, it's inconvenient. A fault in any circuit trips all AC power. In an off-grid system where AC power is limited and valuable, losing everything because of a faulty kettle is frustrating. RCBOs provide the same protection but only trip the faulted circuit.", fix: "Use individual RCBOs for each AC circuit. The additional cost is minimal compared to the convenience and improved fault isolation. A registered electrician can advise on the correct consumer unit layout." },
    ],
  },

  // ── 9. AU Shore Power Hookup ───────────────────────────────────────────────
  {
    id: "au-shore-power",
    category: "ac",
    title: "Shore Power Hookup for Australian Caravans and Off-Grid Systems",
    subtitle: "Inlet types, polarity testing, and safe connection practices for Australian 240V caravan parks and domestic sockets.",
    difficulty: "Intermediate",
    time: "15 min",
    icon: "ri-plug-2-line",
    color: "text-[#b84020]",
    border: "border-[#b84020]/20",
    bg: "bg-[#b84020]/5",
    tools: ["Polarity tester", "Multimeter", "Insulation resistance tester (electrician)", "Torque wrench"],
    materials: ["Caravan inlet (15A or 32A)", "Shore power lead with correct plug", "RCD (30mA Type A)", "Circuit breaker or RCBO"],
    safetyNote: "Shore power inlet installation must be performed by a licensed electrician. Incorrect installation can cause electrocution or fire.",
    nextGuideId: null,
    steps: [
      { title: "Choose the correct inlet type", detail: "Australian caravans use either a 15A or 32A inlet. 15A is standard for most caravans and camper trailers. 32A is for larger caravans with high AC loads (air conditioning, electric heating). The inlet must be IP44-rated (weatherproof) and mounted in an accessible location. Common brands: Ampfibian, HPM, Clipsal.", tip: "Match your inlet to your expected maximum AC load. A 15A inlet provides 3.6kW (240V × 15A). A 32A inlet provides 7.7kW. Most caravans are fine with 15A." },
      { title: "Install the inlet correctly", detail: "The inlet must be installed by a licensed electrician. It must be wired through an RCD (30mA Type A minimum) and a circuit breaker or RCBO. The wiring must be rated for the current (2.5mm² for 15A, 4mm² or 6mm² for 32A). The inlet must be bonded to the vehicle's earth system.", warning: "Never install a shore power inlet yourself. This is low voltage (240V) work and must be done by a licensed electrician." },
      { title: "Use the correct shore power lead", detail: "The lead from the park's socket to your inlet must be rated for the current and have the correct plug. For 15A inlets: use a 15A round-pin plug to 15A socket lead (often called a 'caravan lead' or 'extension lead'). For 32A inlets: use a 32A round-pin plug to 32A socket lead. The lead must be heavy-duty with 2.5mm² or 4mm² conductors.", tip: "Buy a quality shore power lead from a caravan accessory shop. Cheap leads from hardware stores may be undersized and overheat under continuous load." },
      { title: "Test polarity before connecting", detail: "Before plugging into a park socket, test the socket's polarity with a polarity tester. The tester should show: active (brown) correct, neutral (blue) correct, earth (green/yellow) present. If polarity is reversed or earth is missing, do not connect. Report it to the park management.", warning: "Reversed polarity on an inverter, MPPT, or DC-DC charger will destroy the device instantly when the fuse is inserted. A visual inspection of every connection — checking that positive goes to positive and negative goes to negative — takes 10 minutes and can save thousands of dollars in destroyed equipment.", fix: "Always test park socket polarity with a polarity tester before connecting. If reversed, do not connect. Report it to park management and ask them to have an electrician fix it. Use a polarity-protected inlet if available." },
      { title: "Connect and verify", detail: "Plug the lead into the park socket first, then into your inlet. Check that your RCD test button works. Verify voltage at an outlet with a multimeter — it should read 240V ±10%. Check that the inverter has switched to shore power mode (if you have an inverter-charger).", toolLink: { label: "Ask about shore power in Community", to: "/community", icon: "ri-question-answer-line" } },
      { title: "Disconnect safely", detail: "When leaving, turn off all AC loads. Unplug from your inlet first, then from the park socket. Never pull a live lead from the socket — the arcing can damage the contacts and is a fire risk. Coil the lead neatly and store it dry.", tip: "Never leave a shore power lead connected in wet conditions without proper weather protection. Water ingress into plugs and sockets causes corrosion and arcing." },
    ],
    mistakes: [
      { severity: "danger", icon: "ri-fire-line", title: "Installing a shore power inlet without an electrician", short: "Shore power inlet installation is 240V work. Doing it yourself is illegal and dangerous.", detail: "A shore power inlet connects directly to 240V mains. Incorrect wiring can cause: electrocution (if active touches the metal inlet or vehicle chassis), fire (if connections are loose or undersized), and RCD failure (if the earth is not properly connected). In Australia, this work must be performed by a licensed electrician who will test polarity, insulation resistance, and RCD functionality.", fix: "Always hire a licensed electrician to install the shore power inlet, RCD, and distribution board. Obtain a compliance certificate. Never attempt this work yourself." },
      { severity: "danger", icon: "ri-shield-cross-line", title: "Using a standard 10A lead on a 15A or 32A inlet", short: "An undersized lead overheats under continuous load and can catch fire.", detail: "A standard 10A extension lead uses 1.0mm² or 1.5mm² conductors. If you use this to supply a 15A or 32A load, the cable will overheat. PVC insulation begins to soften at 70°C. Under a sustained 15A load, a 1.0mm² cable can reach 90°C+ — melting the insulation and creating a fire hazard. The plug contacts can also overheat and arc.", fix: "Use a properly rated shore power lead: 2.5mm² conductors for 15A, 4mm² or 6mm² for 32A. Buy from a caravan accessory shop, not a hardware store. The lead should be marked with its current rating." },
      { severity: "warning", icon: "ri-error-warning-line", title: "Not testing park socket polarity before connecting", short: "Reversed polarity at a park socket means your 'neutral' wire is live — appliances remain dangerous even when switched off.", detail: "Caravan park sockets are sometimes wired incorrectly, especially in older parks or after DIY repairs by unqualified staff. Reversed polarity means the active and neutral wires are swapped. When you connect, your appliance switches now break the neutral instead of the active. The appliance internals remain live at 240V even when switched off. Touching any internal part (changing a light bulb, cleaning a kettle) gives you a lethal shock.", fix: "Always test park socket polarity with a polarity tester before connecting. If reversed, do not connect. Report it to park management and ask them to have an electrician fix it. Use a polarity-protected inlet if available." },
      { severity: "warning", icon: "ri-drop-line", title: "Leaving shore power leads connected in wet conditions", short: "Water ingress into plugs causes corrosion, high resistance, and arcing.", detail: "Shore power leads left on wet ground or in puddles allow water to seep into the plug and socket contacts. Water causes corrosion, which increases contact resistance. High-resistance contacts heat up under load. The heat can melt the plastic housing and ignite surrounding material. Wet plugs also present an electrocution risk.", fix: "Never leave shore power connections in standing water. Use weatherproof covers on inlets and plugs. If the lead gets wet, dry it thoroughly before use. Inspect plugs regularly for corrosion and replace if damaged." },
      { severity: "info", icon: "ri-tools-line", title: "Not carrying a polarity tester", short: "A $20 polarity tester can save your life. It's the most important tool in your shore power kit.", detail: "A polarity tester is a small device that plugs into a socket and shows whether the wiring is correct via LEDs. It costs $15–$30 and takes 5 seconds to use. It detects reversed polarity, missing earth, and swapped active/neutral — all of which are common in caravan parks and all of which are lethal.", fix: "Buy a polarity tester and keep it in your shore power kit. Test every socket before connecting. If the tester shows any fault, do not connect." },
    ],
  },

  // ── 10. UK Shore Power Hookup ──────────────────────────────────────────────
  {
    id: "uk-shore-power",
    category: "ac",
    title: "Shore Power Hookup for UK Caravans and Off-Grid Systems",
    subtitle: "Blue CEE connectors, polarity testing, and safe campsite hookup for UK 230V systems.",
    difficulty: "Intermediate",
    time: "15 min",
    icon: "ri-plug-2-line",
    color: "text-[#3a5a3a]",
    border: "border-[#3a5a3a]/20",
    bg: "bg-[#3a5a3a]/5",
    tools: ["Polarity tester", "Multimeter", "Insulation resistance tester (electrician)", "Torque wrench"],
    materials: ["Blue 16A CEE inlet (IEC 60309)", "Hookup lead with correct connectors", "30mA RCD or RCBO", "MCB (if using separate RCD)"],
    safetyNote: "Shore power inlet installation must be performed by a registered electrician. Incorrect installation can cause electrocution or fire.",
    nextGuideId: null,
    steps: [
      { title: "Choose the correct inlet", detail: "UK caravans use a blue 16A CEE inlet (IEC 60309, also known as a 'commando' socket). This is the standard across UK and European caravan sites. The inlet must be IP44-rated (weatherproof) and mounted in an accessible location. Some larger motorhomes use 32A inlets, but 16A is standard for most caravans.", tip: "A 16A inlet at 230V provides 3.7kW. This is enough for most caravan loads (kettle, heater, charger) but not for high-power air conditioning. Calculate your expected AC load before choosing." },
      { title: "Install the inlet and protection", detail: "The inlet must be installed by a registered electrician. It must be wired through a 30mA RCD (BS 7671 Section 721 requirement) and an MCB or RCBO. The wiring must be rated for 16A (2.5mm² minimum). The inlet earth pin must be connected to the main earthing terminal. Supplementary bonding of all metal parts is required.", warning: "Never install a hookup inlet yourself. This is notifiable work under Part P and must be done by a registered electrician." },
      { title: "Use the correct hookup lead", detail: "The lead from the site's bollard to your inlet must be a proper caravan hookup lead: blue CEE plug to blue CEE socket, 16A rated, with 2.5mm² conductors, maximum 25m length. The lead should be orange or yellow for visibility and have a weatherproof rating.", tip: "Buy a quality hookup lead from a caravan accessory shop. Avoid cheap leads from discount stores — they often have undersized conductors and poor weatherproofing." },
      { title: "Test the site bollard before connecting", detail: "Before plugging in, test the site's socket with a polarity tester. The tester should show: live (brown) correct, neutral (blue) correct, earth (green/yellow) present. If polarity is reversed or earth is missing, do not connect. Report it to the site warden.", warning: "Reversed polarity on campsite bollards is common. It makes switched appliances remain live internally even when turned off." },
      { title: "Connect and verify", detail: "Plug into the site bollard first, then into your inlet. Press the RCD test button — it should trip immediately. Reset the RCD. Check voltage at an outlet with a multimeter (should read 230V ±10%). Verify your inverter-charger has switched to shore power mode and is charging the battery.", toolLink: { label: "Ask about UK hookup in Community", to: "/community", icon: "ri-question-answer-line" } },
      { title: "Disconnect and store safely", detail: "Turn off all AC loads. Unplug from your inlet first, then from the bollard. Never pull a live lead from a socket — arcing damages contacts and is a fire risk. Coil the lead neatly (not too tight — it damages the conductors) and store it dry.", tip: "Never leave a hookup lead connected in wet grass or puddles. Water ingress into CEE connectors causes corrosion and high-resistance contacts that overheat." },
    ],
    mistakes: [
      { severity: "danger", icon: "ri-fire-line", title: "Installing a hookup inlet without a registered electrician", short: "Hookup inlet installation is notifiable work under Part P. DIY installation is illegal and dangerous.", detail: "Installing a new AC circuit or inlet in a caravan is notifiable work under Part P of the Building Regulations. It must be performed by a registered electrician (NICEIC, ELECSA, NAPIT) or notified to Building Control. Beyond the legal requirement, incorrect installation can cause electrocution (if live touches the metal inlet or chassis), fire (from loose or undersized connections), and RCD failure (if earth is not properly connected).", fix: "Always use a registered electrician to install the hookup inlet, RCD, MCB/RCBO, and supplementary bonding. They will issue a compliance certificate. Never attempt this work yourself." },
      { severity: "danger", icon: "ri-shield-cross-line", title: "Using a domestic extension lead as a hookup lead", short: "Domestic extension leads are not rated for continuous outdoor use and can overheat or fail.", detail: "A standard orange domestic extension lead is rated for 10A indoor use. It's not weatherproof, the conductors are typically 1.25mm² (undersized for 16A continuous), and the plug/socket is not designed for outdoor conditions. Using one as a hookup lead creates fire risk from overheating and electrocution risk from water ingress.", fix: "Use only a proper caravan hookup lead: blue CEE 16A connectors, 2.5mm² conductors, weatherproof, maximum 25m. Buy from a caravan accessory shop. The lead should be marked with its rating and have a valid PAT test sticker." },
      { severity: "warning", icon: "ri-error-warning-line", title: "Not testing site bollard polarity before connecting", short: "Reversed polarity on campsite bollards is common. It makes switched appliances remain live internally.", detail: "Campsite bollards are sometimes wired incorrectly, especially on older sites or after maintenance by non-electricians. Reversed polarity means the active and neutral wires are swapped. Your light switch now breaks the neutral wire, not the live wire. The light fitting remains live at 230V even when switched off. Changing a bulb or touching the fitting gives a lethal shock.", fix: "Always test the bollard with a polarity tester before connecting. If reversed, do not connect. Report to the site warden. A polarity tester costs £10–£20 and takes 5 seconds to use." },
      { severity: "warning", icon: "ri-drop-line", title: "Leaving hookup leads in wet grass", short: "Water ingress into CEE connectors causes corrosion, high resistance, and overheating.", detail: "CEE connectors are weatherproof when mated but not when unplugged or lying in water. Water seeps into the pins and sockets, causing corrosion. Corroded contacts have high resistance, which generates heat under load. The heat can melt the plastic housing and ignite surrounding material. Wet connectors also present an electrocution hazard.", fix: "Never leave hookup leads in standing water or wet grass. Use a cable mat or raised cable protector. If connectors get wet, dry thoroughly before use. Inspect pins regularly for green corrosion and replace if damaged." },
      { severity: "info", icon: "ri-tools-line", title: "Not carrying a polarity tester", short: "A £15 polarity tester is the most important safety tool in your hookup kit.", detail: "A polarity tester plugs into a socket and shows wiring status via LEDs. It detects reversed polarity, missing earth, and swapped live/neutral. These faults are common on campsites and all are potentially lethal. The tester costs £10–£20 and takes 5 seconds to use.", fix: "Buy a polarity tester from any electrical retailer. Keep it in your hookup kit. Test every bollard before connecting. If any LED shows a fault, do not connect." },
    ],
  },
];

// ── Combine all guides ───────────────────────────────────────────────────────
export const GUIDES: Guide[] = [
  {
    id: "crimp-lug", category: "crimping", title: "How to Crimp a Cable Lug",
    subtitle: "The most critical skill in any DC build — done right, a crimped lug is stronger than the cable itself.",
    difficulty: "Beginner", time: "10 min", icon: "ri-hammer-line",
    color: "text-[#f97316]", border: "border-[#f97316]/20", bg: "bg-[#f97316]/5",
    tools: ["Hydraulic lug crimper", "Wire cutters", "Heavy-duty cable stripper", "Heat gun"],
    materials: ["Copper compression lug", "Heat shrink tubing", "Battery cable"],
    safetyNote: "Always disconnect the battery before working on any cable that will connect to it.",
    nextGuideId: "mc4-connector",
    steps: [
      { title: "Select the correct lug size", detail: "Match the lug barrel to your cable cross-section. The cable should slide in with light resistance — not loose, not forced. Check our Cable Checker for the correct gauge.", toolLink: { label: "Check cable size in Cable Checker", to: "/cable-checker", icon: "ri-git-branch-line" } },
      { title: "Strip the cable", detail: "Strip insulation to match the barrel depth of the lug — typically 20–30mm. Don't nick the strands.", tip: "Insert the stripped end into the lug barrel before stripping to mark the exact length needed." },
      { title: "Twist and insert the strands", detail: "Twist the exposed strands clockwise. Insert fully into the lug barrel — all strands must be inside, none outside." },
      { title: "Position in the crimper die", detail: "Select the correct die size. Place the lug barrel in the die with the inspection hole facing the indent side.", warning: "Using the wrong die size produces a crimp that looks correct but has poor conductivity." },
      { title: "Apply the crimp", detail: "For a ratchet crimper: squeeze until the ratchet releases. For a hydraulic crimper: pump until the pressure relief valve releases." },
      { title: "Apply heat shrink", detail: "Slide adhesive-lined heat shrink over the crimp, covering the barrel and 20–30mm of cable insulation. Apply heat gun evenly.", tip: "Use dual-wall heat shrink for outdoor or marine installations." },
    ],
    mistakes: [
      { severity: "danger", icon: "ri-fire-line", title: "Using a cheap ratchet crimper on large cable", short: "Ratchet crimpers can't produce a reliable crimp on cable above 16mm².", detail: "A ratchet crimper applies uneven pressure and often produces a crimp that looks correct but has high resistance. On large cable (25mm²+), this resistance generates heat under load — enough to melt insulation or start a fire. Hydraulic crimpers apply even, measured force across the full die.", fix: "Use a hydraulic crimper for any cable 16mm² and above. Ratchet crimpers are fine for ferrules and small terminals only." },
      { severity: "danger", icon: "ri-shield-cross-line", title: "Strands outside the barrel", short: "Any strand left outside the lug barrel creates a sharp point that can arc.", detail: "If even one strand is outside the barrel when you crimp, it becomes a sharp copper spike. Under vibration, it can pierce insulation on adjacent cables and cause a short circuit. Twist strands clockwise before inserting and visually confirm all strands are inside before crimping.", fix: "Twist strands clockwise, insert fully, and look through the inspection hole to confirm all strands are seated before crimping." },
      { severity: "warning", icon: "ri-ruler-line", title: "Wrong lug size for the cable", short: "A lug that's too large leaves gaps; too small and the cable won't insert.", detail: "Lug barrels are sized to specific cable cross-sections. A lug that's too large for the cable leaves air gaps in the crimp — high resistance and a weak mechanical joint. A lug that's too small won't accept the cable without forcing, which damages strands.", fix: "Check the lug manufacturer's cable range. The stripped cable end should slide in with light resistance — not loose, not forced." },
      { severity: "info", icon: "ri-drop-line", title: "Skipping heat shrink", short: "An unprotected crimp will corrode, especially in marine or outdoor environments.", detail: "Bare copper oxidises quickly in humid or salty environments. Oxidation increases resistance at the joint. Adhesive-lined dual-wall heat shrink seals the crimp from moisture and provides strain relief.", fix: "Always apply adhesive-lined heat shrink over every crimp. Use dual-wall for outdoor, marine, or under-bonnet installations." },
    ],
  },
  {
    id: "mc4-connector", category: "crimping", title: "How to Install MC4 Connectors",
    subtitle: "MC4s are the industry standard for solar panel connections — but a bad crimp causes arcing and fires.",
    difficulty: "Beginner", time: "15 min", icon: "ri-sun-line",
    color: "text-yellow-400", border: "border-yellow-400/20", bg: "bg-yellow-400/5",
    tools: ["MC4 crimping tool (brand-matched)", "Wire stripper", "MC4 assembly tool", "Multimeter"],
    materials: ["MC4 male and female connectors", "4mm² or 6mm² PV solar cable"],
    safetyNote: "Solar panels generate voltage in any daylight. Cover panels before working on string wiring.",
    nextGuideId: "ferrules",
    steps: [
      { title: "Use the correct crimping tool", detail: "MC4 connectors require a specific MC4 crimping tool — not a generic terminal crimper.", warning: "Never use pliers or a generic crimper on MC4 pins. This is one of the leading causes of solar array fires." },
      { title: "Strip the cable", detail: "Strip 7–8mm of insulation from the PV cable end. The stripped length must match the pin barrel depth exactly." },
      { title: "Crimp the pin", detail: "Place the MC4 pin into the correct die. Insert the stripped cable end fully. Squeeze until the ratchet releases." },
      { title: "Insert pin into housing", detail: "Push the crimped pin into the housing until it clicks — you should hear and feel a positive click." },
      { title: "Test continuity", detail: "Use a multimeter in continuity mode to verify the connection before connecting to the array.", tip: "Label each connector with the string number and polarity before connecting." },
    ],
    mistakes: [
      { severity: "danger", icon: "ri-fire-line", title: "Using a generic crimper on MC4 pins", short: "The leading cause of solar array fires — a bad MC4 crimp arcs under load.", detail: "MC4 pins require a specific crimping die that matches the pin geometry. A generic crimper produces an oval or irregular crimp that doesn't make full contact with the pin barrel. Under the high currents of a solar array, this creates arcing — which can ignite the connector housing and adjacent wiring.", fix: "Use only an MC4-specific crimping tool. Ideally use the same brand as your connectors (Stäubli, Amphenol, etc.)." },
      { severity: "danger", icon: "ri-close-circle-line", title: "Mixing MC4 brands", short: "Different brands are not mechanically compatible — they can arc or disconnect.", detail: "MC4 is a connector standard, not a single product. Connectors from different manufacturers have slightly different tolerances. Mixing brands can result in a connection that feels secure but has poor contact — or one that disconnects under vibration.", fix: "Use the same brand for all connectors in a string. If replacing a connector, replace both the male and female with the same brand." },
      { severity: "warning", icon: "ri-ruler-line", title: "Wrong strip length", short: "Too short and the pin doesn't grip; too long and insulation is exposed inside the housing.", detail: "MC4 pins have a specific barrel depth — typically 7–8mm. Strip too short and the pin crimps onto insulation rather than conductor. Strip too long and bare conductor is exposed inside the housing, which can arc to the shell.", fix: "Strip exactly 7–8mm. Insert the stripped end into the pin barrel before stripping to mark the correct length." },
      { severity: "info", icon: "ri-check-double-line", title: "Not testing continuity before connecting to the array", short: "A bad crimp found before connection is a 2-minute fix. After, it's a roof job.", detail: "Once MC4 connectors are connected into a string and the array is on the roof, accessing a bad connector is a significant job. A 30-second continuity test with a multimeter before connecting catches bad crimps, wrong polarity, and broken strands.", fix: "Test continuity and polarity on every connector before connecting to the array. Label each connector with string number and polarity." },
    ],
  },
  {
    id: "ferrules", category: "crimping", title: "How to Fit Bootlace Ferrules",
    subtitle: "Ferrules prevent strand splaying in screw terminals — essential for MPPT, inverter, and charger connections.",
    difficulty: "Beginner", time: "5 min", icon: "ri-git-commit-line",
    color: "text-[var(--color-info)]", border: "border-[var(--color-info)]/20", bg: "bg-[var(--color-info)]/5",
    tools: ["Ratchet ferrule crimper", "Wire stripper"],
    materials: ["Bootlace ferrules (correct size)", "Fine-strand wire"],
    nextGuideId: "measure-cut-cable",
    steps: [
      { title: "Select the correct ferrule size", detail: "Ferrule size must match wire cross-section exactly. The wire should fill the ferrule barrel — a loose fit means the wrong size." },
      { title: "Strip and insert wire", detail: "Strip 8–10mm. Push the stripped wire fully into the ferrule barrel. All strands must be inside the metal barrel." },
      { title: "Crimp and insert", detail: "Place in the matching die. Squeeze until the ratchet releases. Insert into the screw terminal and tighten to spec.", tip: "Quality ratchet ferrule crimpers produce a square crimp that locks into screw terminals better." },
    ],
    mistakes: [
      { severity: "danger", icon: "ri-fire-line", title: "Inserting bare fine-strand wire into screw terminals", short: "Strands splay under the screw and create a high-resistance, fire-prone joint.", detail: "Fine-strand wire under a screw terminal gets crushed unevenly. Individual strands splay out, some break, and the effective contact area is tiny. Under load, this joint heats up. Over time, the heat causes further oxidation and resistance — a classic thermal runaway scenario.", fix: "Always fit a ferrule before inserting fine-strand wire into any screw terminal. No exceptions." },
      { severity: "warning", icon: "ri-ruler-line", title: "Wrong ferrule size", short: "A ferrule that's too large leaves gaps; too small and the wire won't insert.", detail: "Ferrule sizes are matched to wire cross-section. A ferrule that's too large for the wire leaves air gaps — poor contact and high resistance. Too small and you can't insert the wire without damaging strands.", fix: "Match ferrule size to wire cross-section exactly. The wire should fill the barrel with no visible gaps." },
      { severity: "info", icon: "ri-settings-3-line", title: "Using a non-ratchet crimper", short: "Non-ratchet crimpers produce inconsistent crimps — some too loose, some too tight.", detail: "A ratchet ferrule crimper applies a consistent, measured force and won't release until the crimp is complete. Non-ratchet crimpers rely on the user applying the right force — which varies. The result is inconsistent crimps that may look fine but have variable contact quality.", fix: "Use a ratchet ferrule crimper. They're inexpensive and produce consistent, square crimps every time." },
    ],
  },
  {
    id: "measure-cut-cable", category: "cable", title: "How to Measure and Cut Cable Correctly",
    subtitle: "Accurate cable lengths prevent voltage drop, reduce waste, and make for a professional-looking install.",
    difficulty: "Beginner", time: "10 min", icon: "ri-ruler-line",
    color: "text-[var(--color-success)]", border: "border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]", bg: "bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]",
    tools: ["Tape measure", "Cable cutters", "Marker pen"],
    materials: ["Battery cable or PV cable"],
    nextGuideId: "route-secure-cables",
    steps: [
      { title: "Route before you cut", detail: "Never measure point-to-point in a straight line. Route a piece of string along the actual path. Add 10% for slack." },
      { title: "Account for both conductors", detail: "Every DC circuit needs a positive AND a negative cable. Cut both at the same time. Label them immediately." },
      { title: "Use the right cutters", detail: "Use cable cutters sized for your cable gauge. Ratchet cable cutters make clean cuts on large cable.", tip: "A clean, square cut is essential for a good crimp.", toolLink: { label: "Size your cable in Cable Checker", to: "/cable-checker", icon: "ri-git-branch-line" } },
      { title: "Label immediately", detail: "Label both ends of every cable as soon as it's cut — circuit name, polarity, and destination." },
    ],
    mistakes: [
      { severity: "warning", icon: "ri-scissors-cut-line", title: "Measuring point-to-point in a straight line", short: "Real cable runs around obstacles — straight-line measurements are always too short.", detail: "A straight-line measurement between two points ignores every bend, corner, and obstacle the cable must navigate. A cable run that measures 800mm point-to-point might need 1.2m of cable once routed around a battery box, through a grommet, and along a frame rail.", fix: "Route a piece of string along the actual cable path. Measure the string. Add 10% for slack and service loops." },
      { severity: "warning", icon: "ri-close-circle-line", title: "Cutting cables too short", short: "A cable that's 50mm too short means starting over — you can't add length.", detail: "Unlike wood, you can't join two short cables together without a proper junction. A cable that's too short means cutting a new one and wasting the short piece. Always cut long and trim to fit — never cut short and hope.", fix: "Cut long, route, and trim to final length. It's always better to have 100mm of extra cable than to be 50mm short." },
      { severity: "info", icon: "ri-price-tag-3-line", title: "Not labelling cables immediately after cutting", short: "Unlabelled cables become a troubleshooting nightmare once the build is closed up.", detail: "When you're cutting multiple cables in a session, they all look identical. Without labels, you'll spend hours tracing cables later — or worse, connect the wrong cable to the wrong terminal.", fix: "Label both ends of every cable immediately after cutting — circuit name, polarity, and destination. Use cable markers or heat-shrink labels." },
    ],
  },
  {
    id: "route-secure-cables", category: "cable", title: "How to Route and Secure Cables",
    subtitle: "Proper cable routing prevents chafing, vibration damage, and makes troubleshooting infinitely easier.",
    difficulty: "Beginner", time: "30 min", icon: "ri-route-line",
    color: "text-[var(--color-accent)]", border: "border-[var(--color-accent)]/20", bg: "bg-[var(--color-accent)]/5",
    tools: ["Cable tie gun", "Drill and step bit", "Conduit cutter"],
    materials: ["Stainless steel cable ties", "Split loom conduit", "Rubber grommets", "Cable clips"],
    nextGuideId: "wire-battery-busbar",
    steps: [
      { title: "Plan the route first", detail: "Walk the cable path and identify sharp edges, heat sources, and moving parts. Mark grommet locations." },
      { title: "Protect every hole through metal", detail: "Any cable passing through a metal panel must have a rubber grommet.", warning: "A chafed cable in a vehicle is a fire risk. Every hole gets a grommet." },
      { title: "Use conduit for exposed runs", detail: "Any cable run not hidden behind a panel should be run in split loom conduit. Secure with clips every 300–400mm." },
      { title: "Separate AC and DC cables", detail: "Route AC and DC cables in separate conduits or at least 50mm apart." },
      { title: "Label at both ends", detail: "Label every cable at both ends before closing up panels.", tip: "Leave a small service loop at each component connection point." },
    ],
    mistakes: [
      { severity: "danger", icon: "ri-fire-line", title: "Cables through metal without grommets", short: "A chafed cable against bare metal is a direct short circuit and fire risk.", detail: "Any cable passing through a hole in a metal panel will eventually chafe against the edge of that hole — especially in a vehicle subject to vibration. The insulation wears through, the conductor contacts the metal body, and you have a direct short circuit. In a 12V system with a large battery, this can deliver hundreds of amps into the fault — enough to start a fire instantly.", fix: "Every hole through metal gets a rubber grommet. No exceptions. If the hole is too large for a grommet, use a grommet strip or edge protector." },
      { severity: "warning", icon: "ri-temp-hot-line", title: "Routing cables near heat sources", short: "Cable insulation softens and fails near exhaust pipes, engines, and heaters.", detail: "Standard PVC cable insulation begins to soften at around 70°C. Near an exhaust pipe or engine, ambient temperatures can exceed this. Once insulation softens, it can contact metal surfaces and chafe through much faster.", fix: "Keep cables at least 100mm from exhaust pipes and heat sources. Use high-temperature cable or conduit in engine bays." },
      { severity: "warning", icon: "ri-plug-line", title: "Mixing AC and DC cables in the same conduit", short: "AC cables induce noise into DC cables — this can cause false readings on monitors.", detail: "AC cables carry alternating current that creates a magnetic field. When DC signal cables run alongside AC cables, this field induces noise into the DC signal. The result is erratic readings on battery monitors and other sensitive electronics.", fix: "Route AC and DC cables in separate conduits or at least 50mm apart. Cross them at 90° if they must intersect." },
      { severity: "info", icon: "ri-scissors-cut-line", title: "Using plastic cable ties on moving parts", short: "Plastic ties become brittle with age and UV exposure — use stainless steel on vehicles.", detail: "Standard nylon cable ties degrade with UV exposure and heat cycling. In a vehicle, they can become brittle and snap within 2–3 years, leaving cables unsecured. Unsecured cables chafe and fail.", fix: "Use stainless steel cable ties for all vehicle installations. Reserve nylon ties for indoor, static installations only." },
    ],
  },
  {
    id: "wire-battery-busbar", category: "wiring", title: "How to Wire a Battery to a Busbar",
    subtitle: "The battery-to-busbar connection is the heart of your DC system — get the sequence and fusing right.",
    difficulty: "Intermediate", time: "45 min", icon: "ri-battery-2-charge-line",
    color: "text-[var(--color-success)]", border: "border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]", bg: "bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]",
    tools: ["Torque wrench", "Multimeter", "Cable cutters", "Hydraulic crimper"],
    materials: ["Flexible DC cable", "Copper compression lugs", "Class T or ANL fuse holder + fuse", "Busbars", "Heat shrink"],
    safetyNote: "Install the fuse LAST — after all cables are connected.",
    nextGuideId: "connect-mppt",
    steps: [
      { title: "Plan the layout", detail: "Position the battery, fuse holder, and busbars. The fuse holder must be within 150–300mm of the battery positive terminal." },
      { title: "Connect the negative cable first", detail: "Run the negative cable from battery negative to the negative busbar. Torque to spec (typically 8–12Nm for M8 bolts)." },
      { title: "Install the fuse holder (unfused)", detail: "Mount the fuse holder within 150–300mm of the battery positive terminal. Run cable to the positive busbar. Do NOT install the fuse yet." },
      { title: "Double-check all connections", detail: "Verify all connections are tight, all lugs are correctly crimped, all heat shrink is applied, and polarity is correct.", toolLink: { label: "Check fuse sizing in Cable Checker", to: "/cable-checker", icon: "ri-git-branch-line" } },
      { title: "Insert the fuse and test", detail: "Insert the fuse. Verify voltage at the positive busbar — it should read battery voltage. Label the fuse holder with the fuse rating." },
    ],
    mistakes: [
      { severity: "danger", icon: "ri-fire-line", title: "Fuse too far from the battery", short: "A fuse more than 300mm from the battery positive terminal doesn't protect the cable between them.", detail: "The fuse protects the cable from the battery to the fuse. If the fuse is 1m from the battery, there's 1m of unfused cable that can carry hundreds of amps in a fault. That cable can overheat and catch fire before the fuse blows.", fix: "Mount the fuse holder within 150–300mm of the battery positive terminal. This is non-negotiable." },
      { severity: "danger", icon: "ri-shield-cross-line", title: "Installing the fuse before all connections are made", short: "An energised system during wiring is a short-circuit and arc flash risk.", detail: "If the fuse is installed while you're still making connections, any accidental contact between a positive cable and the vehicle body or a negative terminal creates a live short circuit. The resulting arc can weld tools to terminals, cause severe burns, and start fires.", fix: "Complete all wiring with the fuse removed. Insert the fuse as the very last step, after a final visual check." },
      { severity: "warning", icon: "ri-ruler-line", title: "Undersizing the main cable", short: "The battery-to-busbar cable carries the total system current — it must be sized for the worst case.", detail: "The main positive and negative cables carry the combined current of every load in the system simultaneously. If you have a 2000W inverter (167A at 12V), a 30A MPPT, and a 20A DC-DC charger, your main cable must handle 217A.", fix: "Add up the maximum current draw of every device in the system. Size the main cable for that total, plus a 25% safety margin." },
      { severity: "info", icon: "ri-tools-line", title: "Not torquing terminal bolts to spec", short: "Hand-tight isn't tight enough — undertorqued terminals heat up under load.", detail: "A terminal bolt that's hand-tight may feel secure but will loosen under vibration and thermal cycling. A loose terminal creates resistance, which creates heat, which causes further loosening — a progressive failure.", fix: "Use a torque wrench on every terminal bolt. Check the battery and busbar manufacturer's torque specifications." },
    ],
  },
  {
    id: "connect-mppt", category: "wiring", title: "How to Connect an MPPT Charge Controller",
    subtitle: "Correct wiring sequence prevents damage to the controller — always connect battery first, solar last.",
    difficulty: "Intermediate", time: "45 min", icon: "ri-cpu-line",
    color: "text-[var(--color-info)]", border: "border-[var(--color-info)]/20", bg: "bg-[var(--color-info)]/5",
    tools: ["Screwdriver", "Multimeter", "Wire stripper", "Ferrule crimper"],
    materials: ["Bootlace ferrules", "DC cable", "Inline fuse or circuit breaker", "MC4 connectors"],
    safetyNote: "Cover solar panels before connecting the solar input. Connect battery first, solar last.",
    nextGuideId: "wire-inverter",
    steps: [
      { title: "Mount the MPPT controller", detail: "Mount on a solid surface with at least 100mm clearance above and below for airflow." },
      { title: "Connect the battery terminals first", detail: "Fit bootlace ferrules on cable ends. Tighten to the torque spec in the manual.", warning: "Never connect the solar input before the battery. Connecting solar first can damage the controller." },
      { title: "Verify battery connection", detail: "The MPPT controller display should illuminate, showing battery voltage." },
      { title: "Connect the solar input", detail: "Uncover panels, connect solar cables. Maintain correct polarity.", toolLink: { label: "Check MPPT sizing in Panel Checker", to: "/panel-checker", icon: "ri-sun-line" } },
      { title: "Configure charge settings", detail: "Set the battery type and correct absorption/float voltages for your battery chemistry.", tip: "For Victron controllers, use the VictronConnect app to configure settings via Bluetooth." },
    ],
    mistakes: [
      { severity: "danger", icon: "ri-fire-line", title: "Connecting solar before battery", short: "Connecting solar first can permanently destroy the MPPT controller.", detail: "MPPT controllers require a battery reference voltage to initialise their internal circuits. If solar is connected first, the controller sees an unloaded panel voltage (which can be 40–50V on a 12V system) with no reference. This can damage or destroy the controller's input stage.", fix: "Battery first, always. Verify the controller display shows battery voltage before connecting the solar input." },
      { severity: "warning", icon: "ri-sun-line", title: "Exceeding the MPPT's maximum input voltage", short: "Too many panels in series will destroy the controller — cold temperatures make it worse.", detail: "MPPT controllers have a maximum PV input voltage (typically 75V, 100V, or 150V). Panel open-circuit voltage (Voc) increases in cold temperatures — sometimes by 10–15%. A string that's within spec on a warm day can exceed the maximum on a cold morning.", fix: "Calculate cold-corrected Voc: panel Voc × temperature coefficient × number of panels in series. This must be below the controller's maximum input voltage." },
      { severity: "warning", icon: "ri-settings-3-line", title: "Wrong charge profile for the battery chemistry", short: "AGM charge settings will damage LiFePO4 batteries — and vice versa.", detail: "Every MPPT controller ships with a default charge profile — often AGM or sealed lead-acid. If you connect a LiFePO4 battery without changing the profile, the controller will apply the wrong absorption voltage and may attempt an equalisation charge that permanently damages lithium cells.", fix: "Set the charge profile to LiFePO4 (or enter the exact voltages from your battery datasheet) before connecting the battery." },
      { severity: "info", icon: "ri-layout-grid-line", title: "Insufficient airflow around the controller", short: "MPPT controllers generate significant heat — poor airflow reduces efficiency and lifespan.", detail: "MPPT controllers dissipate heat through their case. Mounting in an enclosed space with no airflow causes the controller to throttle its output to protect itself — you lose charging performance. Most manufacturers specify minimum clearances (typically 100mm above and below).", fix: "Mount with at least 100mm clearance above and below. Never mount in a sealed enclosure without ventilation." },
    ],
  },
  {
    id: "wire-inverter", category: "wiring", title: "How to Wire an Inverter",
    subtitle: "Inverters draw the highest currents in your system — cable sizing and fusing are critical.",
    difficulty: "Intermediate", time: "60 min", icon: "ri-plug-2-line",
    color: "text-[var(--color-accent)]", border: "border-[var(--color-accent)]/20", bg: "bg-[var(--color-accent)]/5",
    tools: ["Torque wrench", "Hydraulic crimper", "Multimeter", "Cable cutters"],
    materials: ["Large flexible DC cable", "Copper compression lugs", "ANL or Class T fuse holder + fuse", "Heat shrink"],
    safetyNote: "A 2000W inverter on a 12V system draws up to 200A. Undersized cable will overheat and potentially catch fire.",
    nextGuideId: "install-shunt",
    steps: [
      { title: "Calculate the DC current draw", detail: "DC current = inverter watt rating ÷ battery voltage ÷ inverter efficiency. Size your cable for this current plus a 25% margin.", toolLink: { label: "Calculate loads in Inverter Load Planner", to: "/inverter-load-plan", icon: "ri-calculator-line" } },
      { title: "Keep cable runs as short as possible", detail: "Mount the inverter as close to the battery as practical — ideally within 500mm." },
      { title: "Install a dedicated fuse close to the battery", detail: "The inverter needs its own fuse within 150–300mm of the battery positive terminal.", toolLink: { label: "Size the fuse in Cable Checker", to: "/cable-checker", icon: "ri-git-branch-line" } },
      { title: "Connect negative first, then positive via fuse", detail: "Torque the inverter terminal bolt to spec. Do not insert the fuse until all connections are complete." },
      { title: "Test under load", detail: "Run a known load and check the inverter output voltage remains stable. Check DC cable temperature after 10 minutes.", tip: "If the inverter shuts down under load, check battery voltage under load and cable size." },
    ],
    mistakes: [
      { severity: "danger", icon: "ri-fire-line", title: "Undersizing the DC cable to the inverter", short: "A 2000W inverter on 12V draws ~167A — most people use cable that's far too thin.", detail: "Inverters draw the highest DC current of any device in the system. A 2000W inverter at 12V draws approximately 167A at full load. Many builders use 16mm² or 25mm² cable — which is rated for 80–100A. Under sustained load, undersized cable overheats, melts insulation, and can start a fire.", fix: "Calculate DC current: watts ÷ volts ÷ efficiency (0.85). Size cable for that current plus 25% margin. Use our Cable Checker to confirm." },
      { severity: "danger", icon: "ri-shield-cross-line", title: "No dedicated fuse on the inverter positive cable", short: "An unfused inverter cable can deliver thousands of amps in a fault.", detail: "Inverter cables are large and low-resistance. In a fault, they can carry thousands of amps from the battery — far more than any other cable in the system. Without a fuse within 300mm of the battery positive terminal (178mm / 7\" for marine per ABYC E-11), a short circuit in the inverter or its cable will cause catastrophic failure.", fix: "Install an ANL or Class T fuse within 300mm of the battery positive terminal (178mm / 7\" for marine/ABYC E-11). Size the fuse to the cable's ampacity, not the inverter's rating." },
      { severity: "warning", icon: "ri-ruler-line", title: "Long DC cable runs to the inverter", short: "Every extra metre of cable adds resistance and voltage drop — reducing inverter performance.", detail: "Inverter DC cables should be as short as possible — ideally under 500mm. Every metre of cable adds resistance. At 167A, even a small resistance causes significant voltage drop. A 12V inverter that sees 11.5V at its terminals due to cable resistance will shut down under load.", fix: "Mount the inverter as close to the battery as practical. Keep DC cable runs under 500mm where possible. Use the Cable Checker to calculate voltage drop." },
      { severity: "info", icon: "ri-switch-line", title: "Leaving the inverter on 24/7", short: "Inverter idle draw can consume 20–40W — that's 480–960Wh per day for nothing.", detail: "Every inverter draws power even with no AC load connected. A 2000W inverter typically draws 20–40W at idle. Over 24 hours, that's 480–960Wh — a significant portion of a typical van battery's usable capacity.", fix: "Switch the inverter off when not in use. Consider a smart relay or remote switch to control it from the driver's seat." },
    ],
  },
  {
    id: "install-shunt", category: "wiring", title: "How to Install a Battery Shunt Correctly",
    subtitle: "A shunt must be the only path for all negative current — any bypass makes the readings useless.",
    difficulty: "Intermediate", time: "30 min", icon: "ri-dashboard-line",
    color: "text-[#f97316]", border: "border-[#f97316]/20", bg: "bg-[#f97316]/5",
    tools: ["Multimeter", "Torque wrench", "Wire stripper", "Crimper"],
    materials: ["Battery shunt", "Short cable (battery negative to shunt)", "Cable (shunt to negative busbar)", "Battery monitor display unit"],
    nextGuideId: "commissioning-checklist",
    steps: [
      { title: "Understand the shunt position", detail: "The shunt goes in the negative cable between the battery negative terminal and the negative busbar. It must be the ONLY connection between them." },
      { title: "Connect battery negative to shunt input", detail: "Run a short cable from the battery negative terminal to the BATTERY side of the shunt. Keep this cable under 300mm." },
      { title: "Connect shunt output to negative busbar", detail: "All system negatives connect to this busbar — all current flows back through the shunt to the battery." },
      { title: "Verify all negatives go through the shunt", detail: "Trace every negative cable. Every single one must connect to the negative busbar — not directly to the battery negative.", warning: "A single bypass makes the monitor show incorrect current readings." },
      { title: "Calibrate and test", detail: "Power up. With no loads running, current should read 0A. Turn on a known load and verify the monitor shows the correct current draw." },
    ],
    mistakes: [
      { severity: "danger", icon: "ri-close-circle-line", title: "Any device connected directly to battery negative", short: "A single bypass makes the shunt readings permanently wrong.", detail: "The shunt works by measuring all current flowing between the battery negative terminal and the rest of the system. If any device — even a small one like a 12V socket or a temperature sensor — is connected directly to the battery negative terminal instead of the negative busbar, that device's current bypasses the shunt.", fix: "Trace every negative cable in the system. Every single one must connect to the negative busbar — not the battery negative terminal." },
      { severity: "warning", icon: "ri-arrow-left-right-line", title: "Shunt connected backwards", short: "A reversed shunt shows negative current when charging and positive when discharging.", detail: "Shunts are directional — they have a BATTERY side and a LOAD side. If connected backwards, the monitor will show charging as discharging and vice versa. The state of charge calculation will be completely wrong.", fix: "Connect the BATTERY terminal of the shunt to the battery negative. Connect the LOAD terminal to the negative busbar. Verify in the monitor software." },
      { severity: "warning", icon: "ri-settings-3-line", title: "Not configuring the battery capacity in the monitor", short: "Without the correct capacity setting, the SoC percentage is meaningless.", detail: "Battery monitors calculate state of charge by tracking amp-hours in and out relative to the configured battery capacity. If you set 100Ah but have a 200Ah battery, the monitor will show 50% when the battery is actually full.", fix: "Set the battery capacity in the monitor to the actual usable capacity of your battery bank (e.g. 80% of rated capacity for LiFePO4)." },
      { severity: "info", icon: "ri-ruler-line", title: "Long cable between battery negative and shunt", short: "The battery-to-shunt cable should be under 300mm to minimise resistance.", detail: "The cable between the battery negative terminal and the shunt input carries the full system current. A long cable adds resistance and voltage drop. Keep this cable as short as possible — under 300mm.", fix: "Mount the shunt as close to the battery negative terminal as possible. Keep the connecting cable under 300mm." },
    ],
  },
  {
    id: "mount-panels-van", category: "solar", title: "How to Mount Solar Panels on a Van Roof",
    subtitle: "Roof mounting must handle highway speeds, rain, and vibration — the wrong adhesive or bracket will fail.",
    difficulty: "Intermediate", time: "3–4 hours", icon: "ri-car-line",
    color: "text-yellow-400", border: "border-yellow-400/20", bg: "bg-yellow-400/5",
    tools: ["Drill and bits", "Silicone gun", "Torque wrench", "Tape measure"],
    materials: ["Solar panel mounting brackets", "VHB tape or self-tapping screws", "Sikaflex 252 sealant", "Rubber grommets", "Cable entry gland"],
    safetyNote: "Working on a van roof requires a stable platform. Use a proper ladder or scaffolding.",
    nextGuideId: "wire-solar-array",
    steps: [
      { title: "Plan panel placement", detail: "Lay out panels on the roof before drilling. Leave at least 50mm gap between panels for airflow.", toolLink: { label: "Check panel output in Panel Checker", to: "/panel-checker", icon: "ri-sun-line" } },
      { title: "Prepare the roof surface", detail: "Clean the mounting area thoroughly with isopropyl alcohol. Remove all wax, grease, and dirt." },
      { title: "Mount the brackets", detail: "For screw-mounted brackets: drill pilot holes, apply Sikaflex 252 around each hole, install the bracket, torque screws to spec." },
      { title: "Drill the cable entry hole", detail: "Drill a single hole for all panel cables — typically 20–25mm diameter. Install a rubber grommet and cable entry gland.", warning: "A poorly sealed cable entry hole is the most common cause of water leaks in van builds." },
      { title: "Mount panels and route cables", detail: "Lift panels onto the roof and bolt to the brackets. Use stainless steel bolts and nyloc nuts. Secure cables every 300mm." },
    ],
    mistakes: [
      { severity: "danger", icon: "ri-drop-line", title: "Unsealed cable entry holes", short: "A poorly sealed roof penetration is the most common cause of water damage in van builds.", detail: "Water ingress through an unsealed cable entry hole can cause mould, rust, and electrical faults. At highway speed, water is forced into even small gaps. Use a proper cable entry gland with a rubber seal, apply Sikaflex 252 around the base, and seal the inside of the hole as well.", fix: "Use a proper cable entry gland. Apply Sikaflex 252 around the base before screwing down. Seal the inside of the hole with self-amalgamating tape." },
      { severity: "warning", icon: "ri-car-line", title: "Using standard silicone instead of Sikaflex", short: "Standard silicone doesn't bond to painted metal and will peel off at speed.", detail: "Standard bathroom or kitchen silicone is not designed for structural bonding to painted metal. It doesn't adhere well, becomes brittle with UV exposure, and will peel away from the roof surface — taking your bracket with it.", fix: "Use Sikaflex 252 (or equivalent polyurethane adhesive sealant) for all roof penetrations and bracket bonding. Never use standard silicone." },
      { severity: "warning", icon: "ri-sun-line", title: "No gap between panels for airflow", short: "Panels touching the roof with no gap run hotter — reducing output by up to 25%.", detail: "Solar panels lose efficiency as they heat up — typically 0.3–0.5% per degree above 25°C. A panel flat on a van roof with no airflow can reach 70–80°C on a hot day, reducing output by 15–25%.", fix: "Use mounting brackets that provide at least 50mm of clearance between the panel and the roof. Leave 50mm gaps between panels." },
      { severity: "info", icon: "ri-tools-line", title: "Not checking roof strength before drilling", short: "Van roofs have reinforced ribs — drill between them, not through them.", detail: "Van roofs have structural ribs that provide rigidity. Drilling through a rib weakens the roof structure. Brackets should be mounted to the flat sections between ribs, or to the ribs themselves using appropriate brackets.", fix: "Identify the roof ribs before marking any drill positions. Mount brackets to the flat sections between ribs, or use rib-specific mounting brackets." },
    ],
  },
  {
    id: "wire-solar-array", category: "solar", title: "How to Wire a Solar Array (Series vs Parallel)",
    subtitle: "The wiring configuration affects your MPPT input voltage, cable sizing, and shading performance.",
    difficulty: "Intermediate", time: "30 min", icon: "ri-git-branch-line",
    color: "text-[#f97316]", border: "border-[#f97316]/20", bg: "bg-[#f97316]/5",
    tools: ["Multimeter", "MC4 assembly tool", "Wire stripper", "MC4 crimper"],
    materials: ["PV solar cable", "MC4 connectors", "MC4 branch connectors for parallel strings", "MC4 inline fuses"],
    nextGuideId: "use-multimeter",
    steps: [
      { title: "Decide: series or parallel", detail: "Series: voltages add, current stays the same. Parallel: currents add, voltage stays the same." },
      { title: "Calculate series string voltage", detail: "Total Voc = sum of all panel Voc values. Apply cold temperature correction. This cold Voc must be below your MPPT controller's maximum input voltage.", warning: "Exceeding the MPPT controller's maximum input voltage will permanently damage it.", toolLink: { label: "Check MPPT compatibility in Panel Checker", to: "/panel-checker", icon: "ri-sun-line" } },
      { title: "Wire series connections", detail: "Connect the positive MC4 of panel 1 to the negative MC4 of panel 2. Continue for each panel in the string." },
      { title: "Install string fuses for parallel arrays", detail: "Any parallel combination of 2 or more strings requires MC4 inline fuses on each string's positive cable. Fuse rating = 1.56 × panel Isc." },
      { title: "Measure before connecting to MPPT", detail: "Measure the array open-circuit voltage with a multimeter. Verify it matches your calculation." },
    ],
    mistakes: [
      { severity: "danger", icon: "ri-fire-line", title: "Exceeding MPPT maximum input voltage", short: "Overvoltage permanently destroys the MPPT controller — cold temperatures make it worse.", detail: "Panel Voc increases in cold temperatures — by up to 15% in very cold climates. A series string that's within the MPPT's 100V maximum on a warm day can exceed it on a cold morning. Once the MPPT's input stage is destroyed by overvoltage, it's not repairable.", fix: "Calculate cold-corrected Voc: panel Voc × (1 + temperature coefficient × (minimum temperature − 25)). This must be below the MPPT's maximum input voltage." },
      { severity: "danger", icon: "ri-close-circle-line", title: "No string fuses on parallel arrays", short: "Without string fuses, a shorted panel can be backfed by the other strings — causing a fire.", detail: "In a parallel array, each string can backfeed current into a faulted string. If one string has a short circuit, the other strings will push current into the fault. Without string fuses, this current has no protection.", fix: "Install MC4 inline fuses on the positive cable of each string in a parallel array. Fuse rating = 1.56 × panel short-circuit current (Isc)." },
      { severity: "warning", icon: "ri-sun-cloudy-line", title: "Mixing panels with different Voc in series", short: "Mismatched panels in series limit the whole string to the weakest panel's output.", detail: "In a series string, all panels must carry the same current. If panels have different Isc values, the string current is limited to the lowest Isc panel. The other panels are forced to operate below their maximum power point, wasting capacity.", fix: "Use identical panels (same model, same age) in any series string. If mixing is unavoidable, put mismatched panels in separate parallel strings." },
      { severity: "info", icon: "ri-ruler-2-line", title: "Not measuring array voltage before connecting to MPPT", short: "A 30-second measurement confirms your wiring is correct before you connect.", detail: "Before connecting the array to the MPPT, measure the open-circuit voltage with a multimeter. For a series string, it should equal the sum of all panel Voc values. A reading that doesn't match indicates a wiring error or a faulty panel.", fix: "Always measure array Voc with a multimeter before connecting to the MPPT. Verify it matches your calculated value." },
    ],
  },
  {
    id: "use-multimeter", category: "testing", title: "How to Use a Multimeter for DC Systems",
    subtitle: "A multimeter is your most important diagnostic tool — knowing how to use it correctly prevents mistakes and finds faults fast.",
    difficulty: "Beginner", time: "15 min", icon: "ri-ruler-2-line",
    color: "text-[var(--color-info)]", border: "border-[var(--color-info)]/20", bg: "bg-[var(--color-info)]/5",
    tools: ["Digital multimeter with DC voltage, resistance, and continuity modes"],
    materials: [],
    nextGuideId: "commissioning-checklist",
    steps: [
      { title: "Measuring DC voltage", detail: "Set to DC voltage. Select a range above your expected voltage. Connect red probe to positive, black to negative." },
      { title: "Measuring voltage drop", detail: "With the circuit under load, measure voltage at the source and at the load terminal. The difference is the voltage drop. Aim for less than 3%.", toolLink: { label: "Calculate voltage drop in Cable Checker", to: "/cable-checker", icon: "ri-git-branch-line" } },
      { title: "Continuity testing", detail: "Set to continuity mode. Touch probes to each end of a cable — a beep confirms continuity. No beep means a break in the cable." },
      { title: "Checking for shorts", detail: "With the circuit disconnected from the battery, set to resistance. A reading near 0Ω means a short circuit." },
      { title: "Measuring current with a clamp meter", detail: "Clamp around a single conductor. Set to DC amps. The reading shows current flowing through that conductor.", tip: "LiFePO4 has a very flat voltage curve — voltage is almost useless for state of charge." },
    ],
    mistakes: [
      { severity: "danger", icon: "ri-fire-line", title: "Measuring current with probes in the wrong ports", short: "Measuring current with probes in the voltage ports blows the multimeter's internal fuse — or worse.", detail: "Multimeters have separate input ports for voltage/resistance and current measurement. If you try to measure current with the probes in the voltage ports, the multimeter presents near-zero resistance across the circuit — creating a direct short. This blows the internal fuse at best, and can damage the meter or cause an arc at worst.", fix: "Always check which ports your probes are in before measuring. For current, use the dedicated current input port and set the dial to amps." },
      { severity: "warning", icon: "ri-settings-3-line", title: "Using AC voltage mode to measure DC", short: "AC mode on a DC circuit gives a wrong reading — or zero.", detail: "Multimeters have separate AC and DC voltage modes. Using AC mode on a DC circuit will give an incorrect reading — often zero or a very low value. Always select DC voltage (marked V with a straight line and dashes) for DC systems.", fix: "Select DC voltage mode (V⎓) for all DC measurements. AC mode (V~) is only for mains power measurements." },
      { severity: "warning", icon: "ri-battery-line", title: "Trusting voltage alone for LiFePO4 SoC", short: "LiFePO4 has a flat voltage curve — voltage is almost useless for state of charge.", detail: "LiFePO4 batteries maintain a very flat voltage between 20% and 80% SoC — typically 13.2–13.3V for a 12V system. A battery at 80% and one at 20% show nearly identical voltage. Relying on voltage to determine SoC will lead to unexpected shutdowns and potential over-discharge.", fix: "Use a shunt-based battery monitor for accurate SoC. Voltage is only useful at the extremes (below 12.8V = low, above 14.0V = charging)." },
      { severity: "info", icon: "ri-ruler-line", title: "Not accounting for voltage drop under load", short: "Open-circuit voltage looks fine — but under load, the voltage at the device may be much lower.", detail: "Measuring battery voltage with no load gives the open-circuit voltage — which looks healthy. But under load, voltage drops due to cable resistance and battery internal resistance. Always measure voltage at the device terminals under load.", fix: "Measure voltage at the device terminals (not the battery) while the device is running under load. This reveals actual voltage drop in the circuit." },
    ],
  },
  {
    id: "commissioning-checklist", category: "testing", title: "First Power-On Commissioning Checklist",
    subtitle: "A systematic first power-on prevents damage to components and catches wiring errors before they become fires.",
    difficulty: "Intermediate", time: "60 min", icon: "ri-checkbox-multiple-line",
    color: "text-[var(--color-success)]", border: "border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]", bg: "bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]",
    tools: ["Multimeter", "Clamp meter", "IR thermometer (recommended)", "Notebook"],
    materials: [],
    safetyNote: "Have a fire extinguisher within reach during first power-on. Keep the battery fuse accessible.",
    steps: [
      { title: "Pre-power visual inspection", detail: "Before inserting any fuse, check all cable connections are tight, all lugs are correctly crimped, all heat shrink is applied." },
      { title: "Verify polarity at every connection point", detail: "Use a multimeter to check polarity at the positive busbar, at each component's input terminals, and at the battery terminals." },
      { title: "Insert the main battery fuse", detail: "Insert the main battery fuse. Stand clear. There should be no sparks, no smoke, no unusual sounds." },
      { title: "Power on MPPT and inverter", detail: "Verify MPPT shows battery voltage. Switch on the inverter with no AC loads connected. Verify AC output voltage is correct." },
      { title: "Thermal check after 30 minutes", detail: "Check all connections and cables for heat. Any connection warmer than 10°C above ambient indicates a problem.", tip: "Take photos of all thermal readings and keep them as a baseline for future checks.", toolLink: { label: "Log this in your Build Journal", to: "/build-journal", icon: "ri-book-2-line" } },
    ],
    mistakes: [
      { severity: "danger", icon: "ri-fire-line", title: "Skipping the pre-power visual inspection", short: "A reversed polarity connection found before power-on is a 2-minute fix. After, it's a destroyed component.", detail: "Reversed polarity on an inverter, MPPT, or DC-DC charger will destroy the device instantly when the fuse is inserted. A visual inspection of every connection — checking that positive goes to positive and negative goes to negative — takes 10 minutes and can save thousands of dollars in destroyed equipment.", fix: "Before inserting any fuse, visually trace every cable and verify polarity at every connection point. Use a multimeter to confirm." },
      { severity: "danger", icon: "ri-shield-cross-line", title: "No fire extinguisher present at first power-on", short: "First power-on is the highest-risk moment in any build — be prepared.", detail: "Wiring errors, reversed connections, and poor crimps are most likely to manifest at first power-on. If something goes wrong, it can go wrong fast. Having a CO2 or dry powder fire extinguisher within arm's reach is not paranoia — it's basic safety practice for any electrical commissioning.", fix: "Have a CO2 or dry powder fire extinguisher within arm's reach before inserting the main fuse. Know how to use it." },
      { severity: "warning", icon: "ri-temp-hot-line", title: "Not doing a thermal check after 30 minutes", short: "A connection that's warm after 30 minutes under load will get hotter — and eventually fail.", detail: "Poor crimps, loose terminals, and undersized cables don't always fail immediately. They heat up gradually under load. A thermal check with an IR thermometer after 30 minutes of operation reveals hot spots before they become failures.", fix: "After 30 minutes of operation under load, check every connection and cable with an IR thermometer. Investigate anything more than 10°C above ambient." },
      { severity: "info", icon: "ri-book-2-line", title: "Not documenting the commissioning results", short: "Baseline readings taken now are invaluable for diagnosing problems later.", detail: "The readings you take at commissioning — battery voltage, charging current, inverter output voltage, thermal readings — are your baseline. If something changes six months later, you need to know what 'normal' looks like.", fix: "Photograph all meter readings and thermal images at commissioning. Store them in your Build Journal for future reference." },
    ],
  },
  ...AC_GUIDES,
];

export const GUIDE_MAP = Object.fromEntries(GUIDES.map((g) => [g.id, g]));
export const COMPLETED_KEY = "guides_completed_v2";

import { safeParseJson } from "@/lib/safeStorage";

export function loadCompleted(): Set<string> {
  try {
    const raw = localStorage.getItem(COMPLETED_KEY);
    return raw ? new Set(safeParseJson(raw, [] as string[])) : new Set();
  } catch { return new Set(); }
}

export function saveCompleted(set: Set<string>) {
  try { localStorage.setItem(COMPLETED_KEY, JSON.stringify([...set])); } catch { /* noop */ }
}
