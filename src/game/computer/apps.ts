/** The body of an app window, below its title bar, in screen pixels. */
export interface AppArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** An app on the computer's desktop. The computer sends it keys first; it returns true if it used the key. */
export interface ComputerApp {
  onKey(key: string): boolean;
}
