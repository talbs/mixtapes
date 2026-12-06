import { buildShelves } from '../../src/shelves.js';
import playlists from './playlists.js';

export default async function () {
  return buildShelves(await playlists());
}
