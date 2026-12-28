import {useContext} from 'react';
import {Context} from '../kumodocsContext';
import type {KumodocsContext} from '@kumodocs/types';

export default function useKumodocsContext(): KumodocsContext {
  return useContext(Context);
}
