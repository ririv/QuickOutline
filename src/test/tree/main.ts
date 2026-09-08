import { mount } from 'svelte';
import TreeHarness from './TreeHarness.svelte';

mount(TreeHarness, {
    target: document.getElementById('app')!,
});
