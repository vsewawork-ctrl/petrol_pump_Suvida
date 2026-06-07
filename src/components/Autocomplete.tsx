import React, { useState, useEffect, useRef } from 'react';
import { Search, Plus } from 'lucide-react';

interface AutocompleteProps {
  suggestions: string[];
  placeholder: string;
  value: string;
  onChange: (val: string) => void;
  onCreateCustom?: (newVal: string) => void;
  id?: string;
  disabled?: boolean;
}

export default function Autocomplete({
  suggestions,
  placeholder,
  value,
  onChange,
  onCreateCustom,
  id,
  disabled = false,
}: AutocompleteProps) {
  const [query, setQuery] = useState(value);
  const [showDropdown, setShowDropdown] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Sync state if initial value changes
  useEffect(() => {
    setQuery(value);
  }, [value]);

  const filteredSuggestions = query.trim() === ''
    ? []
    : suggestions.filter(item =>
        item.toLowerCase().includes(query.toLowerCase())
      );

  const exactMatch = suggestions.some(
    item => item.toLowerCase() === query.trim().toLowerCase()
  );

  const handleSelect = (item: string) => {
    setQuery(item);
    onChange(item);
    setShowDropdown(false);
    setHighlightedIndex(-1);
  };

  const handleCreate = () => {
    const trimmed = query.trim();
    if (trimmed && onCreateCustom) {
      onCreateCustom(trimmed);
      onChange(trimmed);
      setShowDropdown(false);
      setHighlightedIndex(-1);
    }
  };

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
        // Reset query to last clean value if not matched
        if (value) {
          setQuery(value);
        } else {
          setQuery('');
        }
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [value]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return;
    
    const itemsCount = filteredSuggestions.length + (!exactMatch && query.trim() !== '' && onCreateCustom ? 1 : 0);
    
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!showDropdown) {
        setShowDropdown(true);
        setHighlightedIndex(0);
      } else {
        setHighlightedIndex(prev => (prev < itemsCount - 1 ? prev + 1 : prev));
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex(prev => (prev > 0 ? prev - 1 : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (showDropdown && highlightedIndex >= 0) {
        if (highlightedIndex < filteredSuggestions.length) {
          handleSelect(filteredSuggestions[highlightedIndex]);
        } else if (!exactMatch && onCreateCustom) {
          handleCreate();
        }
      } else if (query.trim() !== '') {
        // If query matches any item, select it. Else check if we can create it
        const match = suggestions.find(s => s.toLowerCase() === query.trim().toLowerCase());
        if (match) {
          handleSelect(match);
        } else if (!exactMatch && onCreateCustom) {
          handleCreate();
        }
      }
    } else if (e.key === 'Escape') {
      setShowDropdown(false);
    }
  };

  // Scroll active suggestion into view
  useEffect(() => {
    if (showDropdown && listRef.current && highlightedIndex >= 0) {
      const activeEl = listRef.current.children[highlightedIndex] as HTMLElement;
      if (activeEl) {
        activeEl.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [highlightedIndex, showDropdown]);

  return (
    <div className="relative w-full" ref={containerRef} id={id}>
      <div className="relative flex items-center">
        <Search className="absolute left-3 w-4 h-4 text-slate-400 pointer-events-none" />
        <input
          type="text"
          value={query}
          disabled={disabled}
          onChange={(e) => {
            setQuery(e.target.value);
            setShowDropdown(true);
            setHighlightedIndex(0);
          }}
          onFocus={() => {
            if (!disabled) setShowDropdown(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="w-full pl-9 pr-4 py-2 text-sm bg-white border border-slate-200 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 disabled:bg-slate-50 disabled:text-slate-400 transition-all font-sans"
        />
      </div>

      {showDropdown && (filteredSuggestions.length > 0 || (query.trim() !== '' && !exactMatch && onCreateCustom)) && (
        <div
          ref={listRef}
          className="absolute left-0 right-0 mt-1 max-h-60 overflow-y-auto bg-white border border-slate-200 rounded-lg shadow-lg z-50 py-1 font-sans"
        >
          {filteredSuggestions.map((item, idx) => (
            <div
              key={item}
              onClick={() => handleSelect(item)}
              className={`px-4 py-2 text-sm cursor-pointer transition-colors ${
                idx === highlightedIndex
                  ? 'bg-sky-50 text-sky-900 border-l-4 border-sky-500'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              {item}
            </div>
          ))}

          {!exactMatch && query.trim() !== '' && onCreateCustom && (
            <div
              onClick={handleCreate}
              className={`px-4 py-2 text-sm cursor-pointer border-t border-slate-50 flex items-center gap-2 text-amber-700 font-medium transition-colors ${
                highlightedIndex === filteredSuggestions.length
                  ? 'bg-amber-50 text-amber-900'
                  : 'hover:bg-amber-50/55'
              }`}
            >
              <Plus className="w-4 h-4" />
              <span>Create custom: "{query.trim()}"</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
