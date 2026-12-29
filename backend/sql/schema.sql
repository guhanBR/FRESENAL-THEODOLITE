-- Fresenal Theodolite MySQL Schema
CREATE DATABASE IF NOT EXISTS fresenal_theodolite
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE fresenal_theodolite;

-- Existing Phase 1 observations table
CREATE TABLE IF NOT EXISTS observations (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  station_name VARCHAR(120) NOT NULL,
  azimuth_deg DECIMAL(9, 5) NOT NULL,
  elevation_deg DECIMAL(8, 5) NOT NULL,
  fresnel_zone_radius_m DECIMAL(10, 4) NULL,
  notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_station_created (station_name, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Phase 18: Players
CREATE TABLE IF NOT EXISTS players (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(60) NOT NULL UNIQUE,
  email VARCHAR(160) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Phase 18: Per-level player progress
CREATE TABLE IF NOT EXISTS level_progress (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  player_id BIGINT UNSIGNED NOT NULL,
  level_id INT UNSIGNED NOT NULL,
  level_name VARCHAR(120) NOT NULL,
  best_score INT UNSIGNED NOT NULL DEFAULT 0,
  completed TINYINT(1) NOT NULL DEFAULT 0,
  completions INT UNSIGNED NOT NULL DEFAULT 0,
  last_played_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_player_level (player_id, level_id),
  CONSTRAINT fk_progress_player FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Phase 18: Game score history
CREATE TABLE IF NOT EXISTS game_scores (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  player_id BIGINT UNSIGNED NOT NULL,
  level_id INT UNSIGNED NOT NULL,
  level_name VARCHAR(120) NOT NULL,
  score INT UNSIGNED NOT NULL DEFAULT 0,
  precision_bonus INT UNSIGNED NOT NULL DEFAULT 0,
  penalties INT UNSIGNED NOT NULL DEFAULT 0,
  beacons_connected INT UNSIGNED NOT NULL DEFAULT 0,
  beacons_total INT UNSIGNED NOT NULL DEFAULT 0,
  completed TINYINT(1) NOT NULL DEFAULT 0,
  duration_seconds INT UNSIGNED NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_scores_level_score (level_id, score DESC),
  CONSTRAINT fk_scores_player FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
