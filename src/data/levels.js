(() => {
  'use strict';

  /**
   * Hand-made campaign, grouped in chapters. Grids use the tokens described
   * in src/puzzle/board.js. Every level must be solvable and unsolved at the
   * start; `npm test` checks both. Chapter names live in the locales under
   * `chapters.<id>`.
   */
  const CHAPTERS = [
    {
      id: 'firstLight',
      levels: [
        String.raw`
          .. .. .. .. ..
          .. .. .. .. ..
          r> .. .. /. ..
          .. .. .. .. ..
          .. .. .. Tr ..
        `,
        String.raw`
          .. .. .. .. ..
          r> .. /. .. ..
          .. .. .. .. ##
          .. .. /. .. Tr
          .. .. .. .. ..
        `,
        String.raw`
          .. .. \. .. \! ..
          .. .. \. .. .. Tr
          .. .. .. .. .. ..
          .. .. .. ## .. ..
          r> .. \. .. ## ..
          .. .. .. .. .. ..
        `,
        String.raw`
          .. .. .. .. .. ..
          r> .. .. /. .. ..
          ## .. .. .. .. ..
          .. \. .. /! \. ..
          .. .. .. ## .. ..
          .. /. .. .. .. Tr
        `,
      ],
    },
    {
      id: 'splitBeams',
      levels: [
        String.raw`
          Tr .. /. .. ..
          .. .. .. .. ..
          r> .. S\ .. Tr
          .. .. .. .. ..
          .. .. .. .. ..
        `,
        String.raw`
          Tb .. .. /. .. ..
          .. .. .. .. .. ..
          .. ## .. .. .. ..
          b> .. .. S\ .. Tb
          .. .. .. .. .. ..
          .. .. .. \. .. ..
        `,
        String.raw`
          .. .. .. gv .. ..
          .. .. .. .. .. ..
          .. \. .. S\ .. ..
          .. .. .. .. .. ..
          .. Tg ## /. .. Tg
          .. .. .. .. .. ..
        `,
        String.raw`
          .. .. .. .. .. .. ..
          .. Tr .. .. .. /. ..
          .. .. .. ## .. .. ..
          r> .. S/ .. .. S\ Tr
          .. .. .. .. .. .. ..
          .. .. /. .. .. .. Tr
          \! .. .. .. .. .. ..
        `,
      ],
    },
    {
      id: 'colours',
      levels: [
        String.raw`
          .. .. .. .. ..
          .. .. .. .. ..
          w> .. S/ Fr Tr
          .. .. .. .. ..
          .. .. /. Fb Tb
        `,
        String.raw`
          .. .. .. .. .. ..
          r> .. /. .. .. ..
          .. .. .. .. ## ..
          .. .. /. .. .. Tm
          .. .. .. .. .. ..
          b> .. .. .. .. \.
        `,
        String.raw`
          g> .. .. .. .. .. /.
          .. .. .. .. .. .. ..
          r> .. /. .. .. .. ..
          .. .. .. .. ## .. ..
          .. .. /. .. .. .. Tw
          .. .. .. .. \. .. \.
          .. .. .. .. b^ .. ..
        `,
        String.raw`
          .. .. .. .. .. .. ..
          w> .. .. S/ Fg /. ..
          .. \. .. .. .. .. ..
          .. .. .. Fc .. .. ..
          .. Tc .. \. ## Ty ..
          .. .. .. .. .. .. ..
          r> .. .. .. .. \. ..
        `,
      ],
    },
    {
      id: 'prisms',
      levels: [
        String.raw`
          .. .. Tr .. ..
          .. .. .. .. ..
          w> .. P. /. ..
          .. .. .. .. ..
          .. .. Tb Tg ..
        `,
        String.raw`
          .. .. yv .. .. ..
          .. .. .. .. .. ..
          .. .. P. .. /. ..
          .. ## .. .. .. ..
          Tg .. \. .. Tm b<
          .. .. .. .. .. ..
        `,
        String.raw`
          .. .. .. .. .. .. ##
          .. .. \. .. /. .. ..
          .. .. .. .. .. .. ..
          w> .. P. .. Tw \. ..
          .. .. .. .. .. .. ..
          .. .. /. .. \. .. ..
          ## .. .. .. .. .. ..
        `,
      ],
    },
    {
      id: 'portals',
      levels: [
        String.raw`
          .. .. .. .. ..
          r> .. O1 ## ..
          .. .. .. .. ..
          .. .. O1 /. ..
          .. .. .. Tr ..
        `,
        String.raw`
          .. bv .. .. .. Tb
          .. .. .. .. .. O2
          .. /. .. O1 .. ..
          .. .. O2 .. .. ..
          O1 .. \. .. .. ..
          .. .. .. .. .. ..
        `,
        String.raw`
          .. \. .. O2 .. .. ..
          .. .. .. .. .. .. ..
          .. .. .. ## .. .. ..
          w> S\ .. Fy O1 .. ..
          .. .. .. Tc .. Ty ..
          .. .. .. .. .. .. ..
          O2 .. Fc \. O1 \. ..
        `,
      ],
    },
    {
      id: 'locks',
      levels: [
        String.raw`
          .. .. K1 .. ..
          .. .. .. .. ..
          g> .. \. .. ..
          .. .. .. .. ..
          r> .. D1 .. Tr
        `,
        String.raw`
          .. .. .. .. .. ..
          b> .. S/ D1 /. ..
          .. .. .. .. .. ..
          K1 .. \. .. .. ..
          .. .. .. .. Tb ..
          .. .. .. .. .. ..
        `,
        String.raw`
          .. .. .. .. .. .. Tm
          .. \. .. D1 .. K2 ..
          .. .. .. .. .. .. ..
          w> S\ .. D2 Fm .. \.
          K1 .. .. .. .. /. ..
          .. .. .. .. .. .. ..
          .. .. .. .. .. g^ ..
        `,
      ],
    },
  ];

  /** Every campaign level in order, with its number (from 1) and chapter. */
  const LEVELS = CHAPTERS
    .flatMap((chapter) => chapter.levels.map((grid) => ({ chapter: chapter.id, grid })))
    .map((level, index) => ({ ...level, number: index + 1 }));

  Object.assign(Keeper, { CHAPTERS, LEVELS });
})();
