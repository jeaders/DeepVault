export type SearchDoc = {
  identifier: string;
  title?: string | string[];
  creator?: string | string[];
  mediatype?: string;
  description?: string | string[];
  year?: string | number;
  date?: string;
  publicdate?: string;
  downloads?: number;
  item_size?: number | string;
  avg_rating?: string | number;
  num_reviews?: number;
  language?: string | string[];
  licenseurl?: string;
  subject?: string | string[];
  format?: string | string[];
  collection?: string | string[];
  publisher?: string;
  type?: string;
};

export type ItemFile = {
  name: string;
  source?: string;
  format?: string;
  size?: string | number;
  md5?: string;
  sha1?: string;
  mtime?: string | number;
  original?: string;
  title?: string;
  track?: string | number;
  album?: string;
  artist?: string;
  length?: string;
  height?: string | number;
  width?: string | number;
};

export type ItemMetadata = {
  files?: ItemFile[];
  files_count?: number;
  item_size?: number | string;
  metadata?: Record<string, unknown>;
  server?: string;
  d1?: string;
  d2?: string;
  dir?: string;
};

export type SearchParams = {
  query: string;
  mediatype: string;
  format: string;
  language: string;
  collection: string;
  yearFrom: string;
  yearTo: string;
  sort: string;
  page: number;
  rows: number;
};

export type FileKind =
  | "image"
  | "audio"
  | "video"
  | "text"
  | "pdf"
  | "archive"
  | "torrent"
  | "code"
  | "binary";
