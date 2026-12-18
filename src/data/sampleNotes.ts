export interface SampleNoteDeck {
  id: string;
  label: string;
  subject: string;
  notes: string;
}

export const SAMPLE_NOTES: SampleNoteDeck[] = [
  {
    id: 'biology-atp',
    label: 'Cellular Respiration',
    subject: 'Biology',
    notes: `Cellular Respiration Overview (Lecture 7)

Cellular respiration is the metabolic process by which cells oxidize glucose to produce adenosine triphosphate (ATP), the primary energy currency of the cell. The overall equation is C6H12O6 + 6 O2 -> 6 CO2 + 6 H2O + ~30–32 ATP.

1. Glycolysis (Cytoplasm)
- Occurs in the cytosol and does NOT require oxygen (anaerobic).
- Breaks one 6-carbon glucose molecule into two 3-carbon pyruvate molecules.
- Net yield: 2 ATP (via substrate-level phosphorylation) and 2 NADH.
- Key regulatory enzyme: Phosphofructokinase (PFK), which is inhibited by high ATP and citrate, and activated by AMP.

2. Pyruvate Oxidation & Citric Acid Cycle / Krebs Cycle (Mitochondrial Matrix)
- In the presence of oxygen, pyruvate enters the mitochondrial matrix and is converted into Acetyl-CoA by the pyruvate dehydrogenase complex, releasing 1 CO2 and generating 1 NADH per pyruvate (2 per glucose).
- Each Acetyl-CoA (2 carbons) enters the Citric Acid Cycle by combining with oxaloacetate (4 carbons) to form citrate (6 carbons).
- Per glucose (2 turns of the cycle), the Citric Acid Cycle yields: 2 ATP (or GTP), 6 NADH, 2 FADH2, and 4 CO2.

3. Oxidative Phosphorylation: Electron Transport Chain & Chemiosmosis (Inner Mitochondrial Membrane)
- NADH and FADH2 donate high-energy electrons to protein complexes (Complexes I–IV) embedded in the inner mitochondrial membrane (cristae).
- NADH enters at Complex I; FADH2 enters at Complex II (which does not pump protons), so NADH generates more ATP than FADH2.
- Oxygen acts as the final electron acceptor at Complex IV, combining with electrons and H+ to form water (H2O). Without oxygen, the entire electron transport chain backs up and stops.
- Proton pumping creates an electrochemical gradient (proton-motive force) in the intermembrane space.
- Protons flow back into the matrix through ATP synthase (chemiosmosis), driving the synthesis of ~26–28 ATP per glucose.

4. Fermentation (Anaerobic Alternative)
- When oxygen is absent, cells regenerate NAD+ from NADH so glycolysis can continue producing 2 ATP per glucose.
- Lactic acid fermentation (e.g., human muscle cells during intense exercise) reduces pyruvate to lactate.
- Alcoholic fermentation (e.g., yeast) converts pyruvate into ethanol and CO2.`,
  },
  {
    id: 'econ-monetary',
    label: 'Monetary Policy',
    subject: 'Macroeconomics',
    notes: `Central Banking & Monetary Policy (Week 5 Notes)

Monetary policy refers to actions taken by a central bank (such as the Federal Reserve or ECB) to manage the money supply, interest rates, and credit conditions to promote maximum employment, stable prices, and moderate long-term interest rates.

Core Policy Tools:
1. Open Market Operations (OMO): The buying and selling of government securities (Treasury bonds) on the open market. Buying bonds injects reserves into the banking system, lowering short-term interest rates (like the Federal Funds Rate). Selling bonds drains reserves, raising interest rates.
2. Discount Rate: The interest rate the central bank charges commercial banks for short-term collateralized loans from the discount window. Lowering the discount rate encourages bank borrowing and expands liquidity.
3. Reserve Requirements / Interest on Reserve Balances (IORB): Adjusting the fraction of deposits banks must hold or the interest paid on reserves held at the central bank. Raising IORB gives banks an incentive to hold reserves rather than lend them out, tightening financial conditions.

Expansionary vs. Contractionary Policy:
- Expansionary ("Dovish") Policy: Used during recessions or periods of high unemployment. The central bank lowers policy rates and buys assets to stimulate aggregate demand (AD). Lower interest rates reduce borrowing costs for business investment (I) and household durable consumption (C), and can depreciate the domestic currency, boosting net exports (NX).
- Contractionary ("Hawkish") Policy: Used when inflation exceeds target levels (typically 2%). The central bank raises interest rates to cool overheating demand, reduce credit growth, and anchor inflation expectations.

Transmission Lags & The Liquidity Trap:
- Monetary policy operates with "long and variable lags" (often 12–18 months to affect real GDP and inflation).
- Zero Lower Bound (ZLB) / Liquidity Trap: When nominal interest rates approach 0%, conventional rate cuts lose traction because cash yields 0%. Central banks then turn to unconventional tools such as Quantitative Easing (QE)—large-scale purchases of long-term bonds and mortgage-backed securities—and Forward Guidance (explicitly communicating the expected future path of policy rates).`,
  },
  {
    id: 'cs-virtual-memory',
    label: 'Virtual Memory',
    subject: 'Operating Systems',
    notes: `Operating Systems: Virtual Memory & Paging

Virtual memory is a memory management abstraction that gives each process the illusion of having a large, private, contiguous address space, independent of the actual size and fragmentation of physical RAM.

1. Pages and Frames
- A process's virtual address space is divided into fixed-size blocks called pages (commonly 4 KB).
- Physical memory (RAM) is divided into matching fixed-size blocks called page frames.
- A virtual address splits into two parts: a Virtual Page Number (VPN) and a Page Offset. The offset remains unchanged during translation.

2. Page Tables & The MMU
- The Operating System maintains a per-process Page Table mapping each VPN to a Physical Frame Number (PFN), along with control bits: Valid/Present bit, Read/Write permissions, User/Supervisor bit, Dirty (modified) bit, and Accessed (reference) bit.
- The Memory Management Unit (MMU) in hardware translates virtual addresses to physical addresses on every memory access.
- Page Fault: Occurs when a process accesses a virtual page whose Valid bit is 0 (meaning the page is not currently in RAM—it may be on disk swap space or not yet allocated). The CPU traps to the OS page-fault handler, which loads the page from disk into a free frame, updates the page table, and restarts the faulting instruction.

3. TLB (Translation Lookaside Buffer)
- Because a page table resides in RAM, translating an address naively doubles memory access time.
- The TLB is a fast, small hardware cache inside the MMU storing recent VPN-to-PFN translations.
- A TLB hit resolves translation in ~1 CPU cycle; a TLB miss requires a hardware or software page-table walk.
- On a context switch between processes, the TLB entries for the old process must be flushed or tagged with an Address Space Identifier (ASID).

4. Page Replacement & Thrashing
- When RAM is full and a page fault occurs, the OS must evict a victim page using a replacement algorithm:
  - Optimal (Belady's): Evicts the page used farthest in the future (theoretical benchmark).
  - LRU (Least Recently Used): Evicts the page not used for the longest time; approximates temporal locality.
  - Clock (Second-Chance): Hardware-friendly approximation of LRU using a circular buffer and Accessed bit.
- Thrashing occurs when a system spends more time swapping pages between RAM and disk than executing instructions because the combined working sets of active processes exceed physical memory.`,
  },
];
