import React, { useState } from 'react';
import {
  Check,
  Compass,
  GraduationCap,
  HelpCircle,
  Layers,
  Lock,
  LogIn,
  LogOut,
  MessageSquare,
  Pencil,
  Plus,
  Search,
  Settings,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { AppView, ConversationRecord, Language, UserProfile } from '../types';
import { filterConversations } from '../utils/chatHelpers';
import { getUiStrings } from '../utils/i18n';
import { getIdentitySearchSuggestions } from '../utils/identityIntents';
import { SVG_STUDIO_ENABLED } from '../config/features';
import { BrandLogo } from './BrandLogo';

interface SidebarProps {
  isOpen: boolean;
  onCloseMobile: () => void;
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  conversations: ConversationRecord[];
  activeConversationId: string | null;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  onRenameConversation: (id: string, title: string) => void;
  onDeleteConversation: (id: string) => void;
  user: UserProfile | null;
  authReady: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  language: Language;
  isSigningIn?: boolean;
  onOpenToolkit: () => void;
  studentToolsRequireLogin?: boolean;
  onSearchSuggestionSelect?: (question: string) => void;
  medium?: 'en' | 'hi' | 'hinglish';
}

export function Sidebar({
  isOpen,
  onCloseMobile,
  activeView,
  onSelectView,
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewChat,
  onRenameConversation,
  onDeleteConversation,
  user,
  authReady,
  onSignIn,
  onSignOut,
  language,
  isSigningIn = false,
  onOpenToolkit,
  studentToolsRequireLogin = true,
  onSearchSuggestionSelect,
  medium,
}: SidebarProps) {
  const effectiveMedium = medium ?? language;
  const t = getUiStrings(effectiveMedium);
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  const filtered = filterConversations(conversations, search);
  const searchSuggestions = onSearchSuggestionSelect ? getIdentitySearchSuggestions(search, 4) : [];

  const startRename = (conv: ConversationRecord, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(conv.id);
    setEditingTitle(conv.title);
  };

  const commitRename = (id: string) => {
    const clean = editingTitle.trim();
    if (clean) {
      onRenameConversation(id, clean);
    }
    setEditingId(null);
  };

  const handleNav = (view: AppView) => {
    onSelectView(view);
    onCloseMobile();
  };

  const navItems: { id: AppView; label: string; icon: typeof Compass }[] = [
    {
      id: 'handwritten',
      label:
        effectiveMedium === 'hi'
          ? 'असाइनमेंट नोट्स बिल्डर'
          : 'Assignment Notes Builder',
      icon: Pencil,
    },
    { id: 'explore', label: t.exploreAi, icon: Compass },
    ...(SVG_STUDIO_ENABLED ? [{ id: 'studio' as AppView, label: t.svgStudio, icon: Layers }] : []),
    { id: 'settings', label: t.settings, icon: Settings },
    { id: 'help', label: t.help, icon: HelpCircle },
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white dark:bg-[#0B1221] border-r border-[#E4E7F5] dark:border-slate-800/80 text-slate-900 dark:text-slate-100 select-none">
      {/* Brand header */}
      <div className="flex items-center justify-between px-4 h-16 shrink-0">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#004AC6] rounded-xl pr-1"
          aria-label="Your AI — Start new chat"
        >
          <BrandLogo size={34} priority className="ring-1 ring-black/10 dark:ring-white/10" />
          <div className="flex flex-col leading-tight">
            <span className="font-display text-[17px] tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
              {t.brandTitle}
            </span>
          </div>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-[#EFF4FF] dark:hover:bg-slate-800/70 transition-colors"
          aria-label="Close sidebar"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Primary New Chat button */}
      <div className="px-3 pb-3">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] text-white px-4 py-2.5 text-sm font-medium shadow-sm shadow-[#004AC6]/20 transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#004AC6] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0B1221]"
        >
          <Plus className="h-4 w-4" />
          <span>{t.newChat}</span>
        </button>
      </div>

      {/* Search */}
      <div className="px-3 pb-2">
        <label className="relative block">
          <span className="sr-only">{t.searchPlaceholder}</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && searchSuggestions.length > 0 && onSearchSuggestionSelect) {
                e.preventDefault();
                const q = language === 'hi' ? searchSuggestions[0].questionHi : searchSuggestions[0].question;
                onSearchSuggestionSelect(q);
                setSearch('');
                onCloseMobile();
              }
            }}
            placeholder={t.searchPlaceholder}
            aria-label={t.searchPlaceholder}
            className="w-full rounded-xl bg-[#F4F6FD] dark:bg-[#131C30] border border-transparent focus:border-[#004AC6]/40 focus:bg-white dark:focus:bg-[#162138] pl-8 pr-7 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none transition-all"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </label>

        {searchSuggestions.length > 0 && onSearchSuggestionSelect && (
          <div
            role="listbox"
            aria-label="Quick suggestions"
            className="mt-1.5 rounded-xl border border-[#DCE2F3] dark:border-slate-700/80 bg-[#F8FAFF] dark:bg-[#131C30] p-1 space-y-0.5 shadow-sm"
          >
            <div className="px-2 pt-1 pb-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {language === 'hi' ? 'सुझाव' : 'Suggestions'}
            </div>
            {searchSuggestions.map((s) => {
              const displayQ = language === 'hi' ? s.questionHi : s.question;
              const displayDesc = language === 'hi' ? s.descriptionHi : s.description;
              return (
                <button
                  key={s.category}
                  type="button"
                  role="option"
                  aria-selected={false}
                  onClick={() => {
                    onSearchSuggestionSelect(displayQ);
                    setSearch('');
                    onCloseMobile();
                  }}
                  className="w-full flex items-start gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-[#EBF2FF] dark:hover:bg-slate-800/80 transition-colors"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#004AC6] dark:text-[#60A5FA] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium leading-snug text-slate-900 dark:text-slate-100">
                      {displayQ}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                      {displayDesc}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* History list */}
      <div className="flex-1 overflow-y-auto px-2 py-2 space-y-0.5">
        <div className="px-2 pb-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
          {t.chatHistory}
        </div>

        {!user && authReady && conversations.length === 0 && (
          <div className="mx-1 rounded-xl border border-[#E4E7F5] dark:border-slate-800/80 bg-[#F7F9FF] dark:bg-[#111A2E] p-3 text-xs text-slate-600 dark:text-slate-400">
            <p className="leading-relaxed">{t.guestSyncHint}</p>
          </div>
        )}

        {user && conversations.length === 0 && (
          <p className="px-2 py-3 text-xs text-slate-500 dark:text-slate-400">{t.noChats}</p>
        )}

        {conversations.length > 0 && filtered.length === 0 && (
          <p className="px-2 py-3 text-xs text-slate-500 dark:text-slate-400">{t.noMatches}</p>
        )}

        {filtered.map((conv) => {
          const isActive = activeView === 'chat' && conv.id === activeConversationId;
          const isEditing = editingId === conv.id;

          if (isEditing) {
            return (
              <div
                key={conv.id}
                className="flex items-center gap-1 rounded-xl bg-[#EFF4FF] dark:bg-[#152038] px-2 py-1.5"
              >
                <input
                  type="text"
                  value={editingTitle}
                  autoFocus
                  onChange={(e) => setEditingTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitRename(conv.id);
                    if (e.key === 'Escape') setEditingId(null);
                  }}
                  aria-label="Edit conversation title"
                  className="flex-1 min-w-0 bg-transparent text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => commitRename(conv.id)}
                  aria-label="Save title"
                  className="p-1 rounded text-emerald-600 dark:text-emerald-400 hover:bg-white/70 dark:hover:bg-slate-700/60"
                >
                  <Check className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditingId(null)}
                  aria-label="Cancel rename"
                  className="p-1 rounded text-slate-400 hover:bg-white/70 dark:hover:bg-slate-700/60"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          }

          return (
            <div
              key={conv.id}
              className={`group flex items-center gap-1 rounded-xl px-2.5 py-1.5 transition-colors ${
                isActive
                  ? 'bg-[#EBF2FF] dark:bg-[#182542] text-[#004AC6] dark:text-[#93C5FD]'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-[#F4F7FF] dark:hover:bg-[#131C30] hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  onSelectConversation(conv.id);
                  onCloseMobile();
                }}
                className="flex-1 min-w-0 flex items-center gap-2 text-left py-0.5 focus-visible:outline-none"
              >
                <MessageSquare className="h-3.5 w-3.5 shrink-0 opacity-65" />
                <span className="truncate text-[13px] font-medium">{conv.title}</span>
              </button>
              <div className="flex items-center shrink-0 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                <button
                  type="button"
                  onClick={(e) => startRename(conv, e)}
                  aria-label={`Rename "${conv.title}"`}
                  className="p-1 rounded hover:bg-white/80 dark:hover:bg-slate-700/70 text-slate-500 dark:text-slate-400"
                >
                  <Pencil className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteConversation(conv.id);
                  }}
                  aria-label={`Delete "${conv.title}"`}
                  className="p-1 rounded hover:bg-red-500/15 text-slate-500 dark:text-slate-400 hover:text-red-500"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Navigation section */}
      <nav aria-label="Primary workspace navigation" className="border-t border-[#E4E7F5] dark:border-slate-800/80 px-2 py-2 space-y-0.5">
        <button
          type="button"
          onClick={() => {
            onOpenToolkit();
            onCloseMobile();
          }}
          className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] font-medium text-[#004AC6] dark:text-[#93C5FD] bg-[#EFF5FF] dark:bg-blue-500/15 hover:bg-[#E1ECFF] dark:hover:bg-blue-500/25 transition-colors whitespace-nowrap shrink-0 mb-1"
        >
          <GraduationCap className="h-4 w-4 shrink-0" />
          <span className="flex-1 text-left truncate">
            {effectiveMedium === 'hi' ? 'स्टूडेंट टूलकिट' : 'Student Toolkit'}
          </span>
          {!user && studentToolsRequireLogin && (
            <Lock className="h-3.5 w-3.5 opacity-70 shrink-0" aria-hidden="true" />
          )}
        </button>
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#EBF2FF] text-[#004AC6] dark:bg-[#1D4ED8]/20 dark:text-[#93C5FD]'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-[#F4F7FF] dark:hover:bg-[#131C30] hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* User profile footer + clean attribution */}
      <div className="border-t border-[#E4E7F5] dark:border-slate-800/80 p-3 space-y-2.5">
        {user ? (
          <div className="flex items-center gap-2.5">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'User avatar'}
                referrerPolicy="no-referrer"
                className="h-8 w-8 rounded-full object-cover shrink-0 border border-[#E4E7F5] dark:border-slate-700"
              />
            ) : (
              <div className="h-8 w-8 rounded-full bg-[#EBF2FF] text-[#004AC6] dark:bg-[#1D4ED8]/25 dark:text-[#93C5FD] flex items-center justify-center text-xs font-semibold shrink-0">
                {(user.displayName || user.email || 'U').slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <div className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                {user.displayName || 'Account'}
              </div>
              <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                {user.email}
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              aria-label={t.signOut}
              title={t.signOut}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-[#F4F7FF] dark:hover:bg-slate-800/80 transition-colors shrink-0"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            disabled={!authReady || isSigningIn}
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-[#DCE2F3] dark:border-slate-700/80 bg-[#F7F9FF] dark:bg-[#131C30] hover:bg-[#EBF2FF] dark:hover:bg-[#1A2640] px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            <LogIn className="h-3.5 w-3.5 text-[#004AC6] dark:text-[#60A5FA]" />
            <span>{isSigningIn ? 'Signing in...' : t.signInGoogle}</span>
          </button>
        )}
        <p className="text-center text-[11px] text-slate-400 dark:text-slate-500 leading-tight truncate">
          {t.developedBy}
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:block w-[268px] shrink-0 h-screen sticky top-0">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {isOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[284px] max-w-[85vw] h-full shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
