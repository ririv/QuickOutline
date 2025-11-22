import React, { useState, useEffect } from 'react';
import { PageLabelRule, PageLabelStyleMap, PageLabelNumberingStyle } from '../model/types';
import { v4 as uuidv4 } from 'uuid';
import { Trash2, Plus, Tag, Play } from 'lucide-react';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
import { Select } from './ui/Select';
import { Panel } from './ui/Panel';

interface PageLabelTabProps {
  onSave: (labels: PageLabelRule[]) => void;
  initialRules?: PageLabelRule[]; 
  totalPages: number;
}

export const PageLabelTab: React.FC<PageLabelTabProps> = ({ onSave, initialRules = [], totalPages = 0 }) => {
  const [rules, setRules] = useState<PageLabelRule[]>(initialRules);
  const [simulatedLabels, setSimulatedLabels] = useState<string[]>([]);
  
  // Form states
  const styleOptions = Object.keys(PageLabelStyleMap).map(key => ({
    value: key,
    label: key
  }));
  
  const [selectedStyle, setSelectedStyle] = useState<string>(styleOptions[0].value);
  const [prefix, setPrefix] = useState<string>('');
  const [startNum, setStartNum] = useState<string>('1');
  const [fromPage, setFromPage] = useState<string>('1');

  // Simulation Logic
  useEffect(() => {
    if (totalPages <= 0) {
        setSimulatedLabels([]);
        return;
    }

    const sortedRules = [...rules].sort((a, b) => a.fromPage - b.fromPage);
    const labels: string[] = [];

    for (let i = 1; i <= totalPages; i++) {
        // Find applicable rule
        let activeRule: PageLabelRule | null = null;
        for (const rule of sortedRules) {
            if (rule.fromPage <= i) {
                activeRule = rule;
            } else {
                break;
            }
        }

        if (!activeRule) {
            labels.push(`${i}`); // Default to decimal 1-based
            continue;
        }

        const offset = i - activeRule.fromPage;
        const value = activeRule.start + offset;
        const formatted = formatNumber(value, activeRule.style);
        labels.push(`${activeRule.prefix}${formatted}`);
    }
    setSimulatedLabels(labels);

  }, [rules, totalPages]);

  const formatNumber = (num: number, style: PageLabelNumberingStyle): string => {
      if (num < 1) return ""; // PDF page labels usually 1-based positive
      switch (style) {
          case "DECIMAL_ARABIC_NUMERALS": return num.toString();
          case "UPPERCASE_ROMAN_NUMERALS": return toRoman(num).toUpperCase();
          case "LOWERCASE_ROMAN_NUMERALS": return toRoman(num).toLowerCase();
          case "UPPERCASE_LETTERS": return toLetters(num).toUpperCase();
          case "LOWERCASE_LETTERS": return toLetters(num).toLowerCase();
          case "NONE": return "";
          default: return num.toString();
      }
  };

  const toRoman = (num: number): string => {
      // Simple Roman numeral converter
      const lookup: { [key: string]: number } = {M:1000,CM:900,D:500,CD:400,C:100,XC:90,L:50,XL:40,X:10,IX:9,V:5,IV:4,I:1};
      let roman = '';
      for ( let i in lookup ) {
        while ( num >= lookup[i] ) {
          roman += i;
          num -= lookup[i];
        }
      }
      return roman;
  };

  const toLetters = (num: number): string => {
      // A, B, ..., Z, AA, AB...
      let s = "";
      while(num > 0){
          let t = (num - 1) % 26;
          s = String.fromCharCode(65 + t) + s;
          num = (num - t)/26 | 0;
      }
      return s || "";
  };

  const addRule = () => {
    const parsedFromPage = parseInt(fromPage, 10);
    const parsedStartNum = parseInt(startNum, 10);

    if (isNaN(parsedFromPage) || parsedFromPage <= 0) {
      alert('Start Page must be a positive number.');
      return;
    }
    if (isNaN(parsedStartNum) || parsedStartNum <= 0) {
      alert('Start Number must be a positive number.');
      return;
    }

    const newRule: PageLabelRule = {
      id: uuidv4(),
      fromPage: parsedFromPage,
      style: PageLabelStyleMap[selectedStyle as keyof typeof PageLabelStyleMap] as PageLabelNumberingStyle,
      prefix: prefix,
      start: parsedStartNum,
    };

    // Sort rules immediately by page number to keep list logical
    setRules(prev => [...prev, newRule].sort((a, b) => a.fromPage - b.fromPage));

    setPrefix('');
    setStartNum('1');
    setFromPage(String(parsedFromPage + 1)); // Auto-increment logic could go here
  };

  const deleteRule = (id: string) => {
    setRules(prev => prev.filter(rule => rule.id !== id));
  };

  const handleApply = () => {
    onSave(rules);
  };

  return (
    <div className="flex h-full w-full bg-zinc-900">
      {/* Main Content Area */}
      <div className="flex-1 flex flex-col max-w-3xl mx-auto w-full p-6 gap-6 overflow-y-auto">
        
        {/* Header */}
        <div className="flex items-center gap-3 pb-2 border-b border-zinc-800">
          <div className="p-2 bg-blue-600/20 rounded-lg text-blue-400">
            <Tag size={24} />
          </div>
          <div>
            <h2 className="text-xl font-bold text-zinc-100">Page Labels</h2>
            <p className="text-xs text-zinc-500">Manage logical page numbers (Roman numerals, prefixes, etc.)</p>
          </div>
        </div>

        {/* Add Rule Panel */}
        <Panel title="Add New Label Rule">
          <div className="grid grid-cols-2 gap-5">
            <Select 
              label="Numbering Style"
              value={selectedStyle}
              onChange={(e) => setSelectedStyle(e.target.value)}
              options={styleOptions}
            />
            <Input 
              label="Label Prefix"
              value={prefix}
              onChange={(e) => setPrefix(e.target.value)}
              placeholder="e.g. 'Preface-'"
            />
            <Input 
              label="Start Numbering At"
              type="number"
              min="1"
              value={startNum}
              onChange={(e) => setStartNum(e.target.value)}
            />
            <Input 
              label="Apply From Page (Physical)"
              type="number"
              min="1"
              value={fromPage}
              onChange={(e) => setFromPage(e.target.value)}
            />
          </div>
          <div className="mt-5 flex justify-end">
            <Button onClick={addRule} className="w-full sm:w-auto">
              <Plus size={16} className="mr-2" />
              Add Rule
            </Button>
          </div>
        </Panel>

        {/* Rules List Panel */}
        <Panel 
          title={`Defined Rules (${rules.length})`} 
          className="flex-1 min-h-[200px]"
          actions={
            <Button size="sm" variant="ghost" onClick={() => setRules([])} disabled={rules.length === 0}>
              Clear All
            </Button>
          }
        >
          {rules.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-zinc-500 py-8 border-2 border-dashed border-zinc-800 rounded-lg">
              <Tag size={32} className="mb-2 opacity-50" />
              <p>No page label rules defined yet.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {rules.map((rule, index) => (
                <div 
                  key={rule.id} 
                  className="group flex items-center justify-between bg-zinc-900/50 border border-zinc-800 p-3 rounded-md hover:border-zinc-600 transition-colors"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center text-xs font-mono text-zinc-500">
                      {index + 1}
                    </div>
                    <div className="flex flex-col">
                      <span className="text-sm text-zinc-200 font-medium">
                        Starts at Physical Page {rule.fromPage}
                      </span>
                      <span className="text-xs text-zinc-500 font-mono mt-0.5">
                        Style: {(Object.keys(PageLabelStyleMap) as Array<keyof typeof PageLabelStyleMap>).find(key => PageLabelStyleMap[key] === rule.style)} 
                        {rule.prefix ? ` • Prefix: "${rule.prefix}"` : ''} 
                        {rule.start > 1 ? ` • Offset: ${rule.start}` : ''}
                      </span>
                    </div>
                  </div>
                  <Button 
                    size="icon" 
                    variant="ghost" 
                    className="text-zinc-500 hover:text-red-400 hover:bg-red-400/10 opacity-0 group-hover:opacity-100 transition-all"
                    onClick={() => deleteRule(rule.id)}
                    title="Delete Rule"
                  >
                    <Trash2 size={16} />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Panel>

        {/* Action Footer */}
        <div className="flex justify-end pt-4 border-t border-zinc-800">
          <Button 
            variant="primary" 
            size="md"
            className="w-full sm:w-auto shadow-lg shadow-blue-900/20"
            onClick={handleApply}
            disabled={rules.length === 0}
          >
            <Play size={16} className="mr-2 fill-current" />
            Apply Page Labels
          </Button>
        </div>
      </div>
    </div>
  );
};
