/**
 * Collezioni curate mostrate nella sezione "Esplora": vetrine tematiche costruite
 * con query predefinite verso Internet Archive. Ogni voce è un punto di partenza
 * pronto all'uso, pensato per far scoprire il catalogo anche senza saperlo cercare.
 */
export type CuratedCollection = {
  id: string;
  title: string;
  blurb: string;
  /** Query Solr inviata come parametro `q` (sintassi avanzata supportata). */
  query: string;
  /** Tipo di media impostato insieme alla query. */
  mediatype: string;
  icon: string;
  /** Classi Tailwind del gradiente decorativo della card. */
  accent: string;
};

export const CURATED: CuratedCollection[] = [
  {
    id: "live",
    title: "Concerti dal vivo",
    blurb: "Migliaia di show registrati dal Live Music Archive: jam band, leggende e scena indipendente.",
    query: "collection:(etree)",
    mediatype: "etree",
    icon: "🎸",
    accent: "from-gold-400/25 to-transparent",
  },
  {
    id: "vinyl",
    title: "78 giri & vinili",
    blurb: "Registrazioni storiche su cilindro e gommalacca: jazz, blues e sonorità del primo Novecento.",
    query: "collection:(georgeblood)",
    mediatype: "audio",
    icon: "🎶",
    accent: "from-aqua-400/25 to-transparent",
  },
  {
    id: "silent",
    title: "Cinema muto",
    blurb: "Film dell'era silenziosa e del primo cinema: comiche, drammi e documentari d'epoca.",
    query: 'mediatype:movies AND subject:"silent film"',
    mediatype: "movies",
    icon: "🎬",
    accent: "from-violet-glow/25 to-transparent",
  },
  {
    id: "manuals",
    title: "Manuali & libri rari",
    blurb: "Folkscanomy: manuali tecnici, libri fuori catalogo e volumi digitalizzati dagli utenti.",
    query: "collection:(folkscanomy)",
    mediatype: "texts",
    icon: "📚",
    accent: "from-gold-400/25 to-transparent",
  },
  {
    id: "software",
    title: "Software retrò",
    blurb: "La Software Library: giochi DOS, sistemi storici, console e programmi dimenticati.",
    query: "collection:(softwarelibrary)",
    mediatype: "software",
    icon: "💾",
    accent: "from-aqua-400/25 to-transparent",
  },
  {
    id: "magazines",
    title: "Riviste d'epoca",
    blurb: "The Magazine Rack: copertine, rubriche e periodici digitalizzati dalla comunità.",
    query: "collection:(magazine_rack)",
    mediatype: "texts",
    icon: "📰",
    accent: "from-violet-glow/25 to-transparent",
  },
];
