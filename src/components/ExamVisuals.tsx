import React from 'react';

/**
 * 1. IELTS Academic Writing Task 1 — Publication-Grade Statistical Chart
 * Styled after official Cambridge IELTS Academic Writing Task 1 figures.
 */
export const IeltsTask1ChartSvg: React.FC = () => {
  const years = ['2015', '2017', '2019', '2021', '2023', '2025'];
  const solar = [14, 21, 30, 42, 54, 68];
  const wind = [22, 26, 31, 35, 39, 44];
  const co2 = [420, 390, 350, 305, 255, 210]; // right axis 0..500

  const chartLeft = 52;
  const chartRight = 468;
  const chartTop = 34;
  const chartBottom = 200;
  const chartH = chartBottom - chartTop;
  const stepX = (chartRight - chartLeft) / years.length;

  const yLeft = (v: number) => chartBottom - (v / 80) * chartH;
  const yRight = (v: number) => chartBottom - (v / 500) * chartH;

  const linePath = co2
    .map((val, i) => {
      const cx = chartLeft + i * stepX + stepX / 2;
      return `${i === 0 ? 'M' : 'L'} ${cx.toFixed(1)} ${yRight(val).toFixed(1)}`;
    })
    .join(' ');

  return (
    <figure className="rounded border border-stone-300 bg-white p-4">
      <figcaption className="mb-2 border-b border-stone-200 pb-2">
        <div className="font-serif text-[13px] font-bold text-stone-900">
          Figure 1. Municipal Renewable Capacity (MW) and Grid Carbon Intensity (2015–2025)
        </div>
        <div className="text-[11px] text-stone-500">
          Source: BandOn Original Synthetic Dataset (IELTS Academic Task 1 Practice)
        </div>
      </figcaption>
      <svg
        viewBox="0 0 520 245"
        className="h-auto w-full select-none"
        role="img"
        aria-label="Bar and line chart showing solar and wind capacity increasing while CO2 intensity falls from 2015 to 2025"
      >
        {/* Horizontal gridlines */}
        {[0, 20, 40, 60, 80].map((tick) => {
          const y = yLeft(tick);
          return (
            <g key={tick}>
              <line
                x1={chartLeft}
                y1={y}
                x2={chartRight}
                y2={y}
                stroke="#E5E7EB"
                strokeWidth="1"
              />
              <text
                x={chartLeft - 8}
                y={y + 3.5}
                textAnchor="end"
                fontSize="10"
                fill="#4B5563"
                fontFamily="ui-sans-serif, system-ui, sans-serif"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {/* Right axis ticks (CO2) */}
        {[0, 125, 250, 375, 500].map((tick) => {
          const y = yRight(tick);
          return (
            <text
              key={tick}
              x={chartRight + 8}
              y={y + 3.5}
              textAnchor="start"
              fontSize="10"
              fill="#7C2D12"
              fontFamily="ui-sans-serif, system-ui, sans-serif"
            >
              {tick}
            </text>
          );
        })}

        {/* Axis Titles */}
        <text
          x="14"
          y="120"
          transform="rotate(-90 14 120)"
          textAnchor="middle"
          fontSize="10"
          fontWeight="600"
          fill="#374151"
        >
          Capacity (MW)
        </text>
        <text
          x="508"
          y="120"
          transform="rotate(90 508 120)"
          textAnchor="middle"
          fontSize="10"
          fontWeight="600"
          fill="#7C2D12"
        >
          CO₂ (g/kWh)
        </text>

        {/* Bars */}
        {years.map((yr, i) => {
          const base = chartLeft + i * stepX + 12;
          const barW = 20;
          const solarY = yLeft(solar[i]);
          const windY = yLeft(wind[i]);
          return (
            <g key={yr}>
              <rect
                x={base}
                y={solarY}
                width={barW}
                height={chartBottom - solarY}
                fill="#1B365D"
              />
              <rect
                x={base + barW + 4}
                y={windY}
                width={barW}
                height={chartBottom - windY}
                fill="#94A3B8"
              />
              <text
                x={base + barW + 2}
                y={chartBottom + 15}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="600"
                fill="#1F2937"
              >
                {yr}
              </text>
            </g>
          );
        })}

        {/* Axes */}
        <line x1={chartLeft} y1={chartTop} x2={chartLeft} y2={chartBottom} stroke="#111827" strokeWidth="1.2" />
        <line x1={chartLeft} y1={chartBottom} x2={chartRight} y2={chartBottom} stroke="#111827" strokeWidth="1.2" />
        <line x1={chartRight} y1={chartTop} x2={chartRight} y2={chartBottom} stroke="#9CA3AF" strokeWidth="1" />

        {/* CO2 Line */}
        <path d={linePath} fill="none" stroke="#B45309" strokeWidth="2.2" />
        {co2.map((val, i) => {
          const cx = chartLeft + i * stepX + stepX / 2;
          const cy = yRight(val);
          return (
            <g key={i}>
              <circle cx={cx} cy={cy} r="3.5" fill="#FFFFFF" stroke="#B45309" strokeWidth="2" />
              <text x={cx} y={cy - 8} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#92400E">
                {val}
              </text>
            </g>
          );
        })}

        {/* Legend */}
        <g transform="translate(88, 228)">
          <rect x="0" y="-8" width="12" height="9" fill="#1B365D" />
          <text x="17" y="0" fontSize="10" fill="#1F2937">Solar PV (MW)</text>

          <rect x="112" y="-8" width="12" height="9" fill="#94A3B8" />
          <text x="129" y="0" fontSize="10" fill="#1F2937">Wind Power (MW)</text>

          <line x1="242" y1="-3.5" x2="262" y2="-3.5" stroke="#B45309" strokeWidth="2.2" />
          <circle cx="252" cy="-3.5" r="3" fill="#FFF" stroke="#B45309" strokeWidth="1.8" />
          <text x="268" y="0" fontSize="10" fill="#7C2D12">Grid CO₂ Intensity (g/kWh)</text>
        </g>
      </svg>
    </figure>
  );
};

/**
 * 2. IELTS Academic Reading — Technical Cross-Section Diagram (Green Roof)
 */
export const IeltsGreenRoofDiagramSvg: React.FC = () => (
  <figure className="my-4 rounded border border-stone-300 bg-white p-3.5">
    <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-stone-600">
      Diagram A · Structural Profile of an Extensive Vegetated Roof
    </div>
    <svg viewBox="0 0 500 185" className="h-auto w-full" role="img" aria-label="Cross-section of a green roof showing four layers and UV protection">
      {/* Solar UV rays */}
      <g stroke="#B45309" strokeWidth="1.5" strokeDasharray="3 2">
        <line x1="90" y1="14" x2="115" y2="46" />
        <line x1="150" y1="14" x2="175" y2="46" />
        <line x1="210" y1="14" x2="235" y2="46" />
      </g>
      <text x="165" y="12" textAnchor="middle" fontSize="10" fontWeight="700" fill="#92400E">
        Peak Solar UV Radiation (Surface Temp -15°C)
      </text>

      {/* Layer 1: Vegetation */}
      <path
        d="M55 58 Q70 36 85 58 Q100 34 115 58 Q130 38 145 58 Q160 35 175 58 Q190 38 205 58 Q220 35 235 58 Q250 38 265 58 L265 64 L55 64 Z"
        fill="#D1FAE5"
        stroke="#065F46"
        strokeWidth="1.2"
      />
      {/* Layer 2: Substrate */}
      <rect x="55" y="64" width="210" height="28" fill="#E7E5E4" stroke="#57534E" strokeWidth="1" />
      {/* Layer 3: Drainage Mat */}
      <rect x="55" y="92" width="210" height="20" fill="#DBEAFE" stroke="#1E40AF" strokeWidth="1" />
      {/* Layer 4: Waterproofing Membrane */}
      <rect x="55" y="112" width="210" height="14" fill="#1E293B" />
      {/* Structural Slab */}
      <rect x="55" y="126" width="210" height="30" fill="#F3F4F6" stroke="#4B5563" strokeWidth="1.2" />
      <text x="160" y="145" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#374151">
        Reinforced Concrete Roof Deck
      </text>

      {/* Callout Lines & Labels */}
      {[
        { y: 54, label: '1. Vegetated Canopy (Evapotranspiration)' },
        { y: 78, label: '2. Lightweight Mineral Substrate' },
        { y: 102, label: '3. Filter & Stormwater Drainage Mat' },
        { y: 119, label: '4. UV-Shielded Waterproofing Membrane' },
      ].map((row) => (
        <g key={row.label}>
          <line x1="268" y1={row.y} x2="294" y2={row.y} stroke="#4B5563" strokeWidth="1" />
          <circle cx="268" cy={row.y} r="2" fill="#111827" />
          <text x="300" y={row.y + 3.5} fontSize="10.5" fontWeight="600" fill="#111827">
            {row.label}
          </text>
        </g>
      ))}
    </svg>
  </figure>
);

/**
 * 3. TOEFL iBT (Jan 2026) Read in Daily Life — Authentic Campus Portal Notice Visual
 */
export const ToeflDailyNoticeGraphic: React.FC = () => (
  <div className="overflow-hidden rounded border border-stone-300 bg-white shadow-sm">
    <div className="flex items-center justify-between bg-[#1B365D] px-4 py-2.5 text-white">
      <div>
        <div className="text-[10px] font-semibold uppercase tracking-widest text-blue-200">
          University Student Portal · Official Notice
        </div>
        <div className="font-serif text-sm font-bold">
          Main Science Library — Finals Week Extended Schedule
        </div>
      </div>
      <span className="rounded border border-white/30 px-2 py-0.5 font-mono text-[10px]">
        REF #LIB-204
      </span>
    </div>
    <div className="border-b border-stone-200 bg-stone-50 px-4 py-2 text-[11px] text-stone-600">
      <strong>From:</strong> Library Operations Office &nbsp;|&nbsp;{' '}
      <strong>Effective:</strong> Monday – Friday (Finals Week)
    </div>
    <div className="space-y-3 p-4 font-serif text-[13.5px] leading-relaxed text-stone-800">
      <p>
        Starting Monday, <strong>Study Floors 2 and 3</strong> will remain open until{' '}
        <strong>2:00 AM</strong> to accommodate exam preparation. Please review the updated
        service windows below before arriving on campus.
      </p>
      <table className="w-full border-collapse border border-stone-300 font-sans text-xs">
        <thead>
          <tr className="bg-stone-100 text-left text-stone-700">
            <th className="border border-stone-300 px-3 py-1.5">Facility</th>
            <th className="border border-stone-300 px-3 py-1.5">Hours</th>
            <th className="border border-stone-300 px-3 py-1.5">Policy</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="border border-stone-300 px-3 py-1.5 font-semibold">Study Floors 2 &amp; 3</td>
            <td className="border border-stone-300 px-3 py-1.5">7:30 AM – 2:00 AM</td>
            <td className="border border-stone-300 px-3 py-1.5">Student ID swipe after 10:00 PM</td>
          </tr>
          <tr>
            <td className="border border-stone-300 px-3 py-1.5 font-semibold">Print &amp; Copy Desk</td>
            <td className="border border-stone-300 px-3 py-1.5">8:00 AM – 9:00 PM</td>
            <td className="border border-stone-300 px-3 py-1.5">Regular closing hours unchanged</td>
          </tr>
          <tr>
            <td className="border border-stone-300 px-3 py-1.5 font-semibold">Group Study Pods</td>
            <td className="border border-stone-300 px-3 py-1.5">8:00 AM – 1:30 AM</td>
            <td className="border border-stone-300 px-3 py-1.5">
              Must be reserved online at least 2 hours in advance
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
);

/**
 * 4. GRE Quantitative Comparison — Official ETS Two-Column Box + Mathematical Coordinate Figure
 */
export const GreQuantDiagramSvg: React.FC<{ showProofOverlay?: boolean }> = ({
  showProofOverlay = false,
}) => (
  <div className="space-y-4">
    {/* Authentic ETS Quantitative Comparison Box */}
    <div className="rounded border border-stone-300 bg-white p-5">
      <div className="mb-4 text-center font-serif text-base text-stone-900">
        <span className="italic">x</span> &gt; 0
      </div>
      <div className="mx-auto grid max-w-md grid-cols-2 gap-8">
        <div className="text-center">
          <div className="border-b-2 border-stone-900 pb-1 text-xs font-bold uppercase tracking-wider text-stone-800">
            Quantity A
          </div>
          <div className="py-4 font-serif text-2xl font-medium text-stone-900">
            <span className="italic">x</span>
            <sup className="text-base">2</sup>
          </div>
        </div>
        <div className="text-center">
          <div className="border-b-2 border-stone-900 pb-1 text-xs font-bold uppercase tracking-wider text-stone-800">
            Quantity B
          </div>
          <div className="py-4 font-serif text-2xl font-medium text-stone-900">
            <span className="italic">x</span>
          </div>
        </div>
      </div>
    </div>

    {/* Mathematical Curve Visual (shown clearly when submitted or inspected) */}
    {showProofOverlay && (
      <figure className="rounded border border-stone-300 bg-white p-4">
        <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-stone-600">
          Visual Verification · Graph of y = x² vs y = x (x &gt; 0)
        </div>
        <svg viewBox="0 0 420 190" className="h-auto w-full" role="img" aria-label="Coordinate graph showing y equals x squared crossing y equals x at 1,1">
          {/* Shaded 0 < x < 1 counterexample band */}
          <rect x="60" y="20" width="110" height="140" fill="#FEF3C7" opacity="0.55" />
          <text x="115" y="36" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#92400E">
            0 &lt; x &lt; 1: B &gt; A
          </text>
          <text x="275" y="36" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#1B365D">
            x &gt; 1: A &gt; B
          </text>

          {/* Axes */}
          <line x1="60" y1="160" x2="380" y2="160" stroke="#111827" strokeWidth="1.2" />
          <line x1="60" y1="160" x2="60" y2="18" stroke="#111827" strokeWidth="1.2" />
          {/* Ticks */}
          <line x1="170" y1="156" x2="170" y2="164" stroke="#111827" />
          <text x="170" y="176" textAnchor="middle" fontSize="10" fill="#111827">1</text>
          <line x1="280" y1="156" x2="280" y2="164" stroke="#111827" />
          <text x="280" y="176" textAnchor="middle" fontSize="10" fill="#111827">2</text>
          <text x="50" y="164" textAnchor="end" fontSize="10" fill="#111827">0</text>
          <text x="50" y="112" textAnchor="end" fontSize="10" fill="#111827">1</text>

          {/* y = x line */}
          <line x1="60" y1="160" x2="335" y2="35" stroke="#475569" strokeWidth="2" strokeDasharray="5 3" />
          <text x="342" y="40" fontSize="10.5" fontWeight="700" fill="#334155">y = x (B)</text>

          {/* y = x^2 curve */}
          <path
            d="M 60 160 Q 140 156 170 110 T 275 20"
            fill="none"
            stroke="#1B365D"
            strokeWidth="2.4"
          />
          <text x="284" y="24" fontSize="10.5" fontWeight="700" fill="#1B365D">y = x² (A)</text>

          {/* Intersection (1, 1) and x=0.5 test point */}
          <circle cx="170" cy="110" r="4" fill="#111827" />
          <text x="180" y="114" fontSize="9.5" fontWeight="600" fill="#111827">(1, 1)</text>
          <circle cx="115" cy="135" r="3.5" fill="#B45309" />
          <circle cx="115" cy="148" r="3.5" fill="#1B365D" />
          <line x1="115" y1="135" x2="115" y2="148" stroke="#B45309" strokeWidth="1.2" />
          <text x="115" y="176" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#92400E">0.5</text>
        </svg>
      </figure>
    )}
  </div>
);

/**
 * 5. TOEFL Listening — Authentic Campus Map / Room Schedule Schematic
 */
export const ToeflCampusMapSvg: React.FC = () => (
  <figure className="rounded border border-stone-300 bg-white p-4">
    <div className="mb-2 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-stone-600">
      <span>Campus Schematic · North Science Quad</span>
      <span className="font-mono text-stone-500">N ↑</span>
    </div>
    <svg viewBox="0 0 480 165" className="h-auto w-full" role="img" aria-label="Campus map showing Hall B and Science Annex Room 204">
      {/* Pathways */}
      <rect x="10" y="10" width="460" height="145" fill="#FAF9F6" stroke="#D6D3D1" />
      <line x1="175" y1="82" x2="295" y2="82" stroke="#A8A29E" strokeWidth="6" strokeDasharray="6 4" />

      {/* Hall B */}
      <rect x="35" y="34" width="140" height="96" fill="#F1F5F9" stroke="#475569" strokeWidth="1.5" />
      <text x="105" y="72" textAnchor="middle" fontSize="12" fontWeight="700" fill="#0F172A">
        HALL B
      </text>
      <text x="105" y="90" textAnchor="middle" fontSize="9.5" fill="#475569">
        Main Lecture Wing
      </text>
      <text x="105" y="106" textAnchor="middle" fontSize="9" fill="#9A3412">
        (Booked until 3:30 PM)
      </text>

      {/* Science Annex */}
      <rect x="295" y="34" width="150" height="96" fill="#EFF6FF" stroke="#1B365D" strokeWidth="1.8" />
      <text x="370" y="66" textAnchor="middle" fontSize="12" fontWeight="700" fill="#1B365D">
        SCIENCE ANNEX
      </text>
      <rect x="322" y="78" width="96" height="36" fill="#FFFFFF" stroke="#1B365D" strokeWidth="1.2" />
      <text x="370" y="100" textAnchor="middle" fontSize="11" fontWeight="700" fill="#1B365D">
        Room 204
      </text>

      {/* Courtyard label */}
      <text x="235" y="66" textAnchor="middle" fontSize="9.5" fill="#57534E">
        Footpath (2 min)
      </text>
    </svg>
  </figure>
);
