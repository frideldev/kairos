import React, { useState } from 'react';
import { Trophy, Medal, Award, Crown, Star, TrendingUp } from 'lucide-react';
import type { User } from '../types/user.types';

interface LeaderboardEntry {
  user: User;
  rank: number;
  xp: number;
  level: number;
  isCurrentUser: boolean;
}

interface LeaderboardTableProps {
  entries: LeaderboardEntry[];
  loading?: boolean;
  showSearch?: boolean;
  itemsPerPage?: number;
  title?: string;
  emptyMessage?: string;
  /** When true, shows only top-4 + current user (max 5 rows) with no search/pagination */
  compact?: boolean;
}

export default function LeaderboardTable({
  entries,
  loading = false,
  showSearch = true,
  itemsPerPage = 10,
  title = 'Ranking',
  emptyMessage = 'No hay datos disponibles',
  compact = false
}: LeaderboardTableProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  // ── Compact mode: top-4 + current user (if outside top-4) ──────────────────
  const getCompactState = (): {
    displayEntries: LeaderboardEntry[];
    showEllipsis: boolean;
  } => {
    const top4 = entries.slice(0, 4);
    const currentUserEntry = entries.find(e => e.isCurrentUser);

    if (!currentUserEntry || currentUserEntry.rank <= 4) {
      // User is already visible in top-4 (or not found)
      return { displayEntries: top4, showEllipsis: false };
    }

    // User is outside top-4 → add as 5th row
    // Show ellipsis if there's a gap between #4 and user's rank
    const showEllipsis = currentUserEntry.rank > 5;
    return { displayEntries: [...top4, currentUserEntry], showEllipsis };
  };

  // ── Full (paginated) mode ───────────────────────────────────────────────────
  // Filter entries based on search term
  const filteredEntries = entries.filter(entry => {
    if (!searchTerm) return true;
    return (
      entry.user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      entry.user.email.toLowerCase().includes(searchTerm.toLowerCase())
    );
  });

  const handleSearchChange = (value: string) => {
    setSearchTerm(value);
    setCurrentPage(1);
  };

  const totalPages = Math.ceil(filteredEntries.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentEntries = filteredEntries.slice(startIndex, endIndex);

  // Resolve what to actually render
  const { displayEntries: compactEntries, showEllipsis } = getCompactState();
  const rowsToRender = compact ? compactEntries : currentEntries;

  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 1:
        return <Crown className="w-6 h-6 text-yellow-600" />;
      case 2:
        return <Medal className="w-6 h-6 text-gray-500" />;
      case 3:
        return <Award className="w-6 h-6 text-orange-500" />;
      default:
        return null;
    }
  };

  const getRankBadgeColor = (rank: number): string => {
    if (rank === 1) return 'bg-yellow-100 text-yellow-800 border-yellow-200';
    if (rank === 2) return 'bg-gray-100 text-gray-700 border-gray-200';
    if (rank === 3) return 'bg-orange-100 text-orange-700 border-orange-200';
    if (rank <= 10) return 'bg-primary-100 text-primary-700 border-primary-200';
    return 'bg-gray-100 text-gray-600 border-gray-200';
  };

  if (loading) {
    return (
      <div className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl p-12 text-center shadow-sm">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500 mx-auto"></div>
        <p className="text-gray-600 dark:text-gray-400 mt-4">Cargando ranking...</p>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl overflow-hidden shadow-sm">
      {/* Header */}
      <div className="p-6 border-b border-gray-200 dark:border-white/10">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <Trophy className="w-6 h-6 text-yellow-600" />
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">{title}</h2>
          </div>
          <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
            <TrendingUp className="w-4 h-4" />
            <span>{filteredEntries.length} estudiantes</span>
          </div>
        </div>

        {/* Search */}
        {showSearch && !compact && (
          <input
            type="text"
            placeholder="Buscar estudiante..."
            value={searchTerm}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="w-full px-4 py-2 bg-white dark:bg-white/10 border border-gray-300 dark:border-white/10 rounded-lg text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-500 focus:outline-none focus:border-primary-500"
          />
        )}
      </div>

      {/* Table */}
      {rowsToRender.length === 0 ? (
        <div className="p-12 text-center">
          <Trophy className="w-16 h-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
          <p className="text-gray-600 dark:text-gray-400">{emptyMessage}</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 dark:bg-white/5 text-gray-600 dark:text-gray-400 text-sm">
                <th className="px-6 py-4 text-left font-medium">Posición</th>
                <th className="px-6 py-4 text-left font-medium">Estudiante</th>
                <th className="px-6 py-4 text-right font-medium">Nivel</th>
                <th className="px-6 py-4 text-right font-medium">XP Total</th>
                <th className="px-6 py-4 text-right font-medium">Progreso</th>
              </tr>
            </thead>
            <tbody>
              {rowsToRender.map((entry, idx) => (
                <React.Fragment key={entry.user.id}>
                  {/* Ellipsis separator: shown before the last row (user) when there's a gap */}
                  {compact && showEllipsis && idx === rowsToRender.length - 1 && (
                    <tr className="border-t border-gray-200 dark:border-white/10">
                      <td colSpan={5} className="px-6 py-2 text-center text-gray-400 dark:text-gray-500 text-sm tracking-widest">
                        · · ·
                      </td>
                    </tr>
                  )}
                  <tr
                    className={`border-t border-gray-200 dark:border-white/10 transition-colors ${
                      entry.isCurrentUser
                        ? 'bg-primary-50 dark:bg-primary-900/20 hover:bg-primary-100 dark:hover:bg-primary-800/30'
                        : 'hover:bg-gray-50 dark:hover:bg-white/5'
                    }`}
                  >
                  {/* Rank */}
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      {getRankIcon(entry.rank)}
                      <span
                        className={`px-3 py-1 rounded-lg font-bold border text-sm ${getRankBadgeColor(
                          entry.rank
                        )}`}
                      >
                        #{entry.rank}
                      </span>
                    </div>
                  </td>

                  {/* Student */}
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      {/* Avatar */}
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-white border-2 border-white ${
                          entry.isCurrentUser
                            ? 'bg-linear-to-br from-primary-500 to-primary-600'
                            : 'bg-linear-to-br from-gray-400 to-gray-500 dark:from-gray-600 dark:to-gray-700'
                        }`}
                      >
                        {entry.user.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-gray-900 dark:text-white font-medium flex items-center gap-2">
                          {entry.user.name}
                          {entry.isCurrentUser && (
                            <span className="px-2 py-0.5 bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300 text-xs rounded">
                              Tú
                            </span>
                          )}
                        </p>
                        <p className="text-gray-600 dark:text-gray-400 text-sm">{entry.user.email}</p>
                      </div>
                    </div>
                  </td>

                  {/* Level */}
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Star className="w-4 h-4 text-yellow-600" />
                      <span className="text-gray-900 dark:text-gray-100 font-bold text-lg">{entry.level}</span>
                    </div>
                  </td>

                  {/* XP */}
                  <td className="px-6 py-4 text-right">
                    <span className="text-yellow-600 font-bold text-lg">
                      {entry.xp.toLocaleString()}
                    </span>
                  </td>

                  {/* Progress to next level */}
                  <td className="px-6 py-4 text-right">
                    <div className="flex flex-col items-end">
                      <span className="text-gray-600 dark:text-gray-400 text-sm mb-1">
                        {entry.xp % 1000}/1000 XP
                      </span>
                      <div className="w-24 bg-gray-200 dark:bg-white/10 rounded-full h-2">
                        <div
                          className="bg-linear-to-r from-primary-500 to-secondary-500 h-2 rounded-full"
                          style={{ width: `${((entry.xp % 1000) / 1000) * 100}%` }}
                        ></div>
                      </div>
                    </div>
                  </td>
                  </tr>
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {!compact && totalPages > 1 && (
        <div className="p-6 border-t border-gray-200 dark:border-white/10">
          <div className="flex items-center justify-between">
            <p className="text-gray-600 dark:text-gray-400 text-sm">
              Mostrando {startIndex + 1}-{Math.min(endIndex, filteredEntries.length)} de{' '}
              {filteredEntries.length}
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="px-4 py-2 bg-gray-600 hover:bg-gray-700 disabled:bg-gray-300 disabled:text-gray-500 text-white rounded-lg transition-colors"
              >
                Anterior
              </button>
              <span className="px-4 py-2 bg-gray-100 dark:bg-white/10 text-gray-900 dark:text-white rounded-lg">
                {currentPage} / {totalPages}
              </span>
              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="px-4 py-2 bg-gray-600 hover:bg-gray-700 disabled:bg-gray-300 disabled:text-gray-500 text-white rounded-lg transition-colors"
              >
                Siguiente
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
