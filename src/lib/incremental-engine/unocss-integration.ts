import { createGenerator, type UnoGenerator } from '@unocss/core';
import { presetWind3 } from '@unocss/preset-wind3';

/**
 * Service to handle dynamic UnoCSS generation for the Shadow DOM.
 * It encapsulates the generator creation and execution logic.
 */
export class UnoCSSService {
    private generator: UnoGenerator | undefined;
    private initPromise: Promise<UnoGenerator> | null = null;

    constructor() {
        this.init();
    }

    private init() {
        // Initialize generator asynchronously
        this.initPromise = createGenerator({
            presets: [presetWind3()],
            variants: [
                (matcher) => {
                    // Scope all utilities to .markdown-body to match our wrapper class
                    if (!matcher.startsWith('markdown-body:')) return matcher;
                    return {
                        matcher: matcher.slice(14),
                        selector: (s) => `.markdown-body ${s}`
                    };
                }
            ]
        }).then(g => {
            this.generator = g;
            console.log('[UnoCSS] Service initialized');
            return g;
        }).catch(e => {
            console.error('[UnoCSS] Init failed:', e);
            throw e;
        });
    }

    /**
     * Generates CSS for the given HTML content.
     * Guaranteed to wait for initialization if called early.
     */
    public async generate(html: string): Promise<string> {
        if (!this.generator && this.initPromise) {
            await this.initPromise;
        }

        if (!this.generator) {
            return '';
        }

        try {
            const { css } = await this.generator.generate(html);
            return css || '';
        } catch (e) {
            console.error('[UnoCSS] Generation error:', e);
            return '';
        }
    }
}

// Singleton instance if needed, or can be instantiated per view
export const unoService = new UnoCSSService();
