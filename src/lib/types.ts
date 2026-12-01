export interface UserProfile {
  email: string;
  name: string;
  picture?: string;
}

export interface SheetMetadata {
  sheetId: string;
  category: string;
  tags: string[];
  notes: string;
  starred: boolean;
  lastExportedAt?: string;
  updatedAt: string;
}

export interface SheetFile {
  id: string;
  name: string;
  webViewLink: string;
  modifiedTime: string;
  createdTime?: string;
  owners: { displayName: string; emailAddress: string }[];
  shared: boolean;
  iconLink?: string;
  // Merged local metadata
  category: string;
  tags: string[];
  notes: string;
  starred: boolean;
  lastExportedAt?: string;
  isDemo?: boolean;
}

export interface SheetTab {
  sheetId: number;
  title: string;
  rowCount: number;
  columnCount: number;
}

export interface SheetGridData {
  spreadsheetId: string;
  title: string;
  tabs: SheetTab[];
  activeTab: string;
  values: string[][];
}

export interface PermissionEntry {
  id: string;
  type: "user" | "group" | "domain" | "anyone";
  role: "owner" | "organizer" | "fileOrganizer" | "writer" | "commenter" | "reader";
  emailAddress?: string;
  displayName?: string;
  photoLink?: string;
}

export interface RevisionEntry {
  id: string;
  modifiedTime: string;
  lastModifyingUser?: {
    displayName?: string;
    emailAddress?: string;
  };
  source: "google_drive" | "local_log";
  summary?: string;
}

export interface ActivityLog {
  id: string;
  sheetId: string;
  sheetName: string;
  action: "edit_cells" | "append_row" | "export" | "update_meta" | "share_add" | "share_remove" | "create_sheet";
  actor: string;
  detail: string;
  timestamp: string;
}
