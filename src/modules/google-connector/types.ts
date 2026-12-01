export interface TabSnapshot {
  sheetId: number;
  title: string;
  rowCount: number;
  columnCount: number;
  frozenRowCount: number;
  frozenColumnCount: number;
  hasFilter: boolean;
  conditionalFormatCount: number;
  formattedValues: string[][];
  formulas: string[][];
}

export interface SpreadsheetSnapshot {
  spreadsheetId: string;
  title: string;
  url: string;
  tabs: TabSnapshot[];
  fetchedAt: string;
  isDemo: boolean;
}
