import { batch, type Setup } from './model';

self.onmessage = ({ data }: MessageEvent<{ setup: Setup; count: number }>) => {
  self.postMessage(batch(data.setup, data.count));
};
