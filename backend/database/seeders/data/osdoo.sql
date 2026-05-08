-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Generation Time: May 08, 2026 at 04:28 PM
-- Server version: 10.4.32-MariaDB
-- PHP Version: 8.2.12

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `osdoo`
--

-- --------------------------------------------------------

--
-- Table structure for table `addresses`
--

CREATE TABLE `addresses` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `user_id` bigint(20) UNSIGNED NOT NULL,
  `label` varchar(255) DEFAULT NULL,
  `address_line` varchar(255) NOT NULL,
  `phone_number` varchar(40) DEFAULT NULL,
  `city` varchar(255) DEFAULT NULL,
  `lat` decimal(10,7) DEFAULT NULL,
  `lng` decimal(10,7) DEFAULT NULL,
  `building` varchar(255) DEFAULT NULL,
  `floor` varchar(255) DEFAULT NULL,
  `note` text DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `addresses`
--

INSERT INTO `addresses` (`id`, `user_id`, `label`, `address_line`, `phone_number`, `city`, `lat`, `lng`, `building`, `floor`, `note`, `created_at`, `updated_at`) VALUES
(1, 7, 'Home', 'Beirut', '76601523', 'Beirut', 0.0000000, 0.0000000, 'Center fawaz', '8', NULL, '2026-04-26 06:35:20', '2026-04-26 06:35:20');

-- --------------------------------------------------------

--
-- Table structure for table `brands`
--

CREATE TABLE `brands` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `restaurant_id` bigint(20) UNSIGNED NOT NULL,
  `name` varchar(255) NOT NULL,
  `slug` varchar(255) NOT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `brands`
--

INSERT INTO `brands` (`id`, `restaurant_id`, `name`, `slug`, `is_active`, `created_at`, `updated_at`) VALUES
(12, 7, 'Fresh Farm', 'fresh-farm', 1, '2026-05-02 10:36:33', '2026-05-02 10:36:33'),
(13, 7, 'Ocean Catch', 'ocean-catch', 1, '2026-05-02 10:36:33', '2026-05-02 10:36:33'),
(14, 7, 'Butcher Choice', 'butcher-choice', 1, '2026-05-02 10:36:33', '2026-05-02 10:36:33'),
(15, 7, 'Green Basket', 'green-basket', 1, '2026-05-02 10:36:33', '2026-05-02 10:36:33'),
(16, 7, 'Bella Care', 'bella-care', 1, '2026-05-02 10:36:33', '2026-05-02 10:36:33'),
(17, 7, 'Spark Tech', 'spark-tech', 1, '2026-05-02 10:36:33', '2026-05-02 10:36:33'),
(18, 7, 'Frost Line', 'frost-line', 1, '2026-05-02 10:36:33', '2026-05-02 10:36:33'),
(19, 7, 'Daily Pantry', 'daily-pantry', 1, '2026-05-02 10:36:33', '2026-05-02 10:36:33'),
(20, 9, 'Market Kitchen', 'market-kitchen', 1, '2026-05-08 04:30:47', '2026-05-08 04:30:47');

-- --------------------------------------------------------

--
-- Table structure for table `cache`
--

CREATE TABLE `cache` (
  `key` varchar(255) NOT NULL,
  `value` mediumtext NOT NULL,
  `expiration` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `cache`
--

INSERT INTO `cache` (`key`, `value`, `expiration`) VALUES
('laravel-cache-5c785c036466adea360111aa28563bfd556b5fba', 'i:30;', 1778184073),
('laravel-cache-5c785c036466adea360111aa28563bfd556b5fba:timer', 'i:1778184073;', 1778184073),
('osdoo-cache-5c785c036466adea360111aa28563bfd556b5fba', 'i:1;', 1778244050),
('osdoo-cache-5c785c036466adea360111aa28563bfd556b5fba:timer', 'i:1778244050;', 1778244050);

-- --------------------------------------------------------

--
-- Table structure for table `cache_locks`
--

CREATE TABLE `cache_locks` (
  `key` varchar(255) NOT NULL,
  `owner` varchar(255) NOT NULL,
  `expiration` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `categories`
--

CREATE TABLE `categories` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `restaurant_id` bigint(20) UNSIGNED NOT NULL,
  `name` varchar(255) NOT NULL,
  `image` varchar(255) DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `categories`
--

INSERT INTO `categories` (`id`, `restaurant_id`, `name`, `image`, `is_active`, `created_at`, `updated_at`) VALUES
(1, 1, 'Burgers', '/storage/categories/ysxagS3ishzc6j5FqYLL1XT9TTmjKCUgOmByEt11.jpg', 1, '2026-04-22 15:02:19', '2026-04-23 13:29:27'),
(5, 1, 'Sandwiches', '/storage/categories/TruNC7hoFtalkMxYXNqCjHjGO8pLUXkqHxqPZMXA.jpg', 1, '2026-05-01 08:48:43', '2026-05-01 08:48:43'),
(6, 1, 'Combos', '/storage/categories/Y7H8Pos0ibExSWFA5lvvWlcfnIErJVZCgzd41Ehb.png', 1, '2026-05-01 08:49:13', '2026-05-01 08:49:13'),
(7, 1, 'Drinks', '/storage/categories/42KaFuVXKp2fFplLy5qEMbZhN3TdZfWx2V4xqE2b.jpg', 1, '2026-05-01 08:50:55', '2026-05-01 08:50:55'),
(8, 1, 'Dips', '/storage/categories/Sz8jzb9k73FozqA4XkDW9PdpFixJjogZyOzZeDam.jpg', 1, '2026-05-01 08:51:41', '2026-05-01 08:51:51'),
(10, 6, 'Burgers', '/storage/categories/6vjb2vtmAOn7QVaVbIwpKORx39qK57qN5rAy38n8.jpg', 1, '2026-05-02 10:35:57', '2026-05-02 10:45:33'),
(11, 6, 'Drinks', '/storage/categories/whG8JieoEey2aIFtUOLnhu9RDcYAdEkjYgWr3q4p.webp', 1, '2026-05-02 10:35:57', '2026-05-02 10:46:00'),
(12, 7, 'Produce', '/storage/categories/eePfKmCONhgjI76P1t6siTIz5pt2w21vEsZQ4kVe.jpg', 1, '2026-05-02 10:36:33', '2026-05-08 07:43:39'),
(13, 7, 'Poultry', '/storage/categories/ttF4wUbsyP0GAWzcG4SCLQBCc9XuyhoMh7U9yInY.webp', 1, '2026-05-02 10:36:33', '2026-05-08 07:42:38'),
(14, 7, 'Butchery', '/storage/categories/T5nwASQb7pAWOFSG9WGyczJ7YigTJFiafRAQZu1h.png', 1, '2026-05-02 10:36:33', '2026-05-08 07:42:23'),
(15, 7, 'Seafood', '/storage/categories/ChWR5ibQu2FGvSzS3Pn9ORbOrqEqapHJgBSEsp9d.jpg', 1, '2026-05-02 10:36:33', '2026-05-08 07:43:17'),
(16, 7, 'Frozen', '/storage/categories/znnNLHKQioTQMDdr4AYFSNvTvlWG8wEm1SzCLNj1.jpg', 1, '2026-05-02 10:36:33', '2026-05-08 07:42:48'),
(17, 7, 'Beauty', '/storage/categories/KZ7dqWcqkGJoX9ojl9vsgVMpDqWPjRx1oSNzFoef.jpg', 1, '2026-05-02 10:36:33', '2026-05-08 07:43:52'),
(18, 7, 'Electronics', '/storage/categories/CCg8tM8czqyGcGCtfkk3HrGCIaTt5oowtkOarSY9.jpg', 1, '2026-05-02 10:36:33', '2026-05-08 07:43:02'),
(20, 8, 'Burgers', '/storage/categories/XY19Onl3wXPGbfZEMV6UgKdbD1YEmjamG7nxKhrV.jpg', 1, '2026-05-02 16:11:10', '2026-05-02 16:11:10'),
(21, 8, 'Energy Drinks', '/storage/categories/8wh8JuR0xaafm512dQTgemGqfAuQFJFDqDW6mlWR.jpg', 1, '2026-05-02 16:11:24', '2026-05-02 16:11:24'),
(25, 9, 'Prepared Meals', '/storage/demo/categories/ready-to-eat.svg', 1, '2026-05-08 04:30:47', '2026-05-08 04:30:47'),
(26, 9, 'Pantry Shelf', '/storage/demo/categories/grocery.svg', 1, '2026-05-08 04:30:47', '2026-05-08 04:30:47'),
(27, 9, 'Bakery', '/storage/demo/categories/bakery.svg', 1, '2026-05-08 04:30:47', '2026-05-08 04:30:47');

-- --------------------------------------------------------

--
-- Table structure for table `customers`
--

CREATE TABLE `customers` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `restaurant_id` bigint(20) UNSIGNED NOT NULL,
  `name` varchar(255) DEFAULT NULL,
  `phone` varchar(255) DEFAULT NULL,
  `email` varchar(255) DEFAULT NULL,
  `address` text DEFAULT NULL,
  `notes` text DEFAULT NULL,
  `tags` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`tags`)),
  `total_orders` int(10) UNSIGNED NOT NULL DEFAULT 0,
  `total_spent` decimal(12,2) NOT NULL DEFAULT 0.00,
  `last_order_at` timestamp NULL DEFAULT NULL,
  `is_guest` tinyint(1) NOT NULL DEFAULT 1,
  `accepts_marketing` tinyint(1) NOT NULL DEFAULT 0,
  `whatsapp_opt_in` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `customers`
--

INSERT INTO `customers` (`id`, `restaurant_id`, `name`, `phone`, `email`, `address`, `notes`, `tags`, `total_orders`, `total_spent`, `last_order_at`, `is_guest`, `accepts_marketing`, `whatsapp_opt_in`, `created_at`, `updated_at`) VALUES
(2, 1, 'imadoo', '76601523', NULL, 'beirut, beirut, fawaz, 8', NULL, NULL, 26, 287.74, '2026-05-02 17:15:38', 1, 0, 0, '2026-04-23 13:54:51', '2026-05-02 17:15:38'),
(3, 1, 'imad', '76601555', NULL, 'sheri3 Barbour, beirut, Bashabuilding, 8', NULL, NULL, 1, 9.86, '2026-04-26 06:42:52', 1, 0, 0, '2026-04-26 06:42:52', '2026-04-26 06:42:52'),
(4, 1, 'Mohammad', '71174532', NULL, 'Nweiru, Beirut, Center fawaz, 8', NULL, NULL, 1, 9.86, '2026-04-26 07:42:05', 1, 0, 0, '2026-04-26 07:42:05', '2026-04-26 07:42:05'),
(5, 7, 'ahmad', '03123456', NULL, 'beirut', NULL, NULL, 0, 0.00, NULL, 0, 0, 0, '2026-05-02 12:42:13', '2026-05-02 12:42:13'),
(6, 6, 'imad sinno', '76601523', NULL, 'beirut, beirut, fawaz, 8', NULL, NULL, 3, 44.95, '2026-05-04 15:57:10', 1, 0, 0, '2026-05-02 17:08:44', '2026-05-04 15:57:10'),
(7, 7, 'imad sinno', '76601523', NULL, 'beirut, beirut, fawaz, 8', NULL, NULL, 2, 39.30, '2026-05-04 16:31:25', 1, 0, 0, '2026-05-02 17:14:02', '2026-05-04 16:31:25'),
(8, 6, 'Maya Haddad', '03111222', 'maya@example.demo', 'Achrafieh, Beirut', 'Seeded public demo customer.', '[\"loyal\"]', 2, 42.25, '2026-05-07 20:32:01', 0, 1, 1, '2026-05-08 04:30:47', '2026-05-08 04:32:01'),
(9, 6, 'Karim Nassar', '03222333', 'karim@example.demo', 'Hamra, Beirut', 'Seeded public demo customer.', '[\"office-lunch\"]', 3, 76.80, '2026-05-07 16:32:01', 0, 1, 1, '2026-05-08 04:30:47', '2026-05-08 04:32:01'),
(10, 6, 'Lea Mansour', '03333444', 'lea@example.demo', 'Mar Mikhael, Beirut', 'Seeded public demo customer.', '[\"new\"]', 1, 18.50, '2026-05-08 00:32:01', 0, 1, 1, '2026-05-08 04:30:47', '2026-05-08 04:32:01'),
(11, 7, 'Maya Haddad', '03111222', 'maya@example.demo', 'Achrafieh, Beirut', 'Seeded public demo customer.', '[\"loyal\"]', 2, 42.25, '2026-05-07 20:32:02', 0, 1, 1, '2026-05-08 04:32:02', '2026-05-08 04:32:02'),
(12, 7, 'Karim Nassar', '03222333', 'karim@example.demo', 'Hamra, Beirut', 'Seeded public demo customer.', '[\"office-lunch\"]', 3, 76.80, '2026-05-07 16:32:02', 0, 1, 1, '2026-05-08 04:32:02', '2026-05-08 04:32:02'),
(13, 7, 'Lea Mansour', '03333444', 'lea@example.demo', 'Mar Mikhael, Beirut', 'Seeded public demo customer.', '[\"new\"]', 1, 18.50, '2026-05-08 00:32:02', 0, 1, 1, '2026-05-08 04:32:02', '2026-05-08 04:32:02'),
(14, 9, 'Maya Haddad', '03111222', 'maya@example.demo', 'Achrafieh, Beirut', 'Seeded public demo customer.', '[\"loyal\"]', 2, 42.25, '2026-05-07 20:32:02', 0, 1, 1, '2026-05-08 04:32:02', '2026-05-08 04:32:02'),
(15, 9, 'Karim Nassar', '03222333', 'karim@example.demo', 'Hamra, Beirut', 'Seeded public demo customer.', '[\"office-lunch\"]', 3, 76.80, '2026-05-07 16:32:02', 0, 1, 1, '2026-05-08 04:32:02', '2026-05-08 04:32:02'),
(16, 9, 'Lea Mansour', '03333444', 'lea@example.demo', 'Mar Mikhael, Beirut', 'Seeded public demo customer.', '[\"new\"]', 1, 18.50, '2026-05-08 00:32:02', 0, 1, 1, '2026-05-08 04:32:02', '2026-05-08 04:32:02');

-- --------------------------------------------------------

--
-- Table structure for table `failed_jobs`
--

CREATE TABLE `failed_jobs` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `uuid` varchar(255) NOT NULL,
  `connection` text NOT NULL,
  `queue` text NOT NULL,
  `payload` longtext NOT NULL,
  `exception` longtext NOT NULL,
  `failed_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `items`
--

CREATE TABLE `items` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `restaurant_id` bigint(20) UNSIGNED NOT NULL,
  `category_id` bigint(20) UNSIGNED NOT NULL,
  `brand_id` bigint(20) UNSIGNED DEFAULT NULL,
  `marketplace_category_id` bigint(20) UNSIGNED DEFAULT NULL,
  `name` varchar(255) NOT NULL,
  `barcode` varchar(64) DEFAULT NULL,
  `price` decimal(10,2) NOT NULL DEFAULT 0.00,
  `is_available` tinyint(1) NOT NULL DEFAULT 1,
  `item_kind` varchar(20) NOT NULL DEFAULT 'food',
  `orders_count` int(10) UNSIGNED NOT NULL DEFAULT 0,
  `views_count` int(10) UNSIGNED NOT NULL DEFAULT 0,
  `last_ordered_at` timestamp NULL DEFAULT NULL,
  `sort_order` int(11) NOT NULL DEFAULT 0,
  `image` varchar(255) DEFAULT NULL,
  `description` text DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `items`
--

INSERT INTO `items` (`id`, `restaurant_id`, `category_id`, `brand_id`, `marketplace_category_id`, `name`, `barcode`, `price`, `is_available`, `item_kind`, `orders_count`, `views_count`, `last_ordered_at`, `sort_order`, `image`, `description`, `created_at`, `updated_at`) VALUES
(1, 1, 1, NULL, NULL, 'Classic Burger', NULL, 7.00, 1, 'food', 1, 0, '2026-05-02 17:15:38', 0, '/storage/items/wmWRjVcNAkKKbgWOndWDsnRpzAsb741dVjOfAjwP.jpg', NULL, '2026-04-22 15:10:08', '2026-05-02 17:15:38'),
(3, 1, 5, NULL, NULL, 'Fajita', NULL, 4.30, 1, 'food', 1, 0, '2026-05-02 17:15:38', 0, '/storage/items/M4PI6Ed0PKesgkwId5qwEjR5aDD7jldA3IeeLNMZ.jpg', 'A fajita sandwich is a Tex-Mex-inspired dish featuring marinated, grilled chicken or beef strips, sautéed bell peppers, and onions, smothered in melted cheese and served on toasted bread or a sub roll', '2026-05-01 08:53:48', '2026-05-02 17:15:38'),
(4, 1, 7, NULL, NULL, 'Pepsi Can', NULL, 1.00, 1, 'food', 0, 0, NULL, 0, '/storage/items/i7dzAF5Va8QsQ3ho3rD8gaXCJQcTCSpAotVyKz81.webp', NULL, '2026-05-01 08:55:09', '2026-05-01 08:55:09'),
(5, 1, 6, NULL, NULL, 'American Burger Meal', NULL, 6.00, 1, 'food', 0, 0, NULL, 0, '/storage/items/XqY3z7frSmMKsaLJD2eHELH4enETJdhD1Z0wr3YP.webp', 'a classic fast-food meal featuring a beef patty, melted American cheese, and traditional toppings served with a side of fries and a drink', '2026-05-01 08:57:59', '2026-05-01 08:57:59'),
(6, 1, 8, NULL, NULL, 'Meyouniss', NULL, 0.75, 1, 'food', 0, 0, NULL, 0, '/storage/items/fRxmPyPN0hBQoAfyrjxzXBPDI5zXKyOyNBaeCBDl.jpg', NULL, '2026-05-01 08:58:50', '2026-05-01 08:58:50'),
(9, 6, 10, NULL, NULL, 'Classic Burger', NULL, 8.99, 1, 'food', 2, 0, '2026-05-04 14:52:41', 0, '/storage/items/4gNKgCIpARwMJNkrO7QhTdq6sNRqVwDgDHtgsnDh.jpg', 'Juicy grilled burger with lettuce, tomato, and house sauce.', '2026-05-02 10:35:57', '2026-05-04 14:52:41'),
(10, 6, 10, NULL, NULL, 'Cheese Burger', NULL, 9.99, 1, 'food', 2, 0, '2026-05-04 14:52:41', 0, '/storage/items/HM1YAFMXqw0c9BUHL2OHFZWB8fo7Ek1tacBMkHpQ.jpg', 'Classic burger with melted cheddar and pickles.', '2026-05-02 10:35:57', '2026-05-04 14:52:41'),
(11, 6, 11, NULL, NULL, 'Cola', NULL, 1.99, 1, 'food', 0, 0, NULL, 0, '/storage/items/iv2sj93JsSuTkurcM31wRIIgJubA1bsuNFbcyVo9.png', 'Cold sparkling soft drink.', '2026-05-02 10:35:57', '2026-05-02 11:03:58'),
(12, 6, 11, NULL, NULL, 'Water', NULL, 0.99, 1, 'food', 1, 0, '2026-05-04 15:57:10', 0, '/storage/items/2jktYj3jGRrjkzZjQKBsO2KJsYpXhWLwJZDJ1Mzv.jpg', 'Still mineral water bottle.', '2026-05-02 10:35:57', '2026-05-04 15:57:10'),
(13, 7, 12, 15, 17, 'Banana Bunch', NULL, 1.80, 1, 'retail', 21, 95, '2026-05-07 04:32:00', 0, '/storage/items/0q5E3ol0zIEOtnciaPKjzHkz6vtGdydZxbVagIAr.jpg', 'Sweet ripe bananas in a family bunch.', '2026-05-02 10:36:33', '2026-05-08 07:36:06'),
(14, 7, 12, 15, 17, 'Cherry Tomatoes', NULL, 2.25, 1, 'retail', 18, 70, '2026-05-06 04:32:00', 0, '/storage/items/lfA3UyT6d2O60TiuITTCC4xNFwdofYVYyA1nybpf.jpg', 'Fresh cherry tomatoes packed for salads and snacks.', '2026-05-02 10:36:33', '2026-05-08 07:37:42'),
(15, 7, 12, 15, 17, 'Baby Spinach', NULL, 2.10, 1, 'retail', 14, 61, '2026-05-04 04:32:00', 0, '/storage/items/NWTNqlmmkzoGzCOzGYyoWakNbzN9Cum1fDap2cc2.webp', 'Tender spinach leaves washed and ready to serve.', '2026-05-02 10:36:33', '2026-05-08 07:36:24'),
(16, 7, 12, 15, 17, 'Avocado Pack', NULL, 4.60, 1, 'retail', 12, 48, '2026-05-05 04:32:00', 0, '/storage/items/heh0qSQ5BdLBDeU7b0bwr0y63DEvqNG2MEg6Ov3M.webp', 'Creamy avocados selected for breakfast and salads.', '2026-05-02 10:36:33', '2026-05-08 07:38:02'),
(17, 7, 12, 12, 17, 'Sweet Oranges', NULL, 3.40, 1, 'retail', 16, 56, '2026-05-02 04:32:00', 0, '/storage/items/hawJmbY1nJOEFX50JgYIYxrlB0tD0HnRaeXEcCFL.webp', 'Juicy oranges packed for fresh juice and lunch boxes.', '2026-05-02 10:36:33', '2026-05-08 07:36:41'),
(18, 7, 12, 12, 17, 'Cucumber Tray', NULL, 1.95, 1, 'retail', 11, 37, '2026-05-01 04:32:00', 0, '/storage/items/UzGmTzBLR2Bx8BJF5wFZLTYzlIIkQJbiVDv4FcTZ.png', 'Crunchy cucumbers for salads and cold mezze.', '2026-05-02 10:36:33', '2026-05-08 07:38:34'),
(19, 7, 13, 12, 19, 'Whole Chicken', NULL, 7.90, 1, 'retail', 22, 81, '2026-05-07 04:32:00', 0, '/storage/items/00GvKJnZfObbnUEFLaLoaqrYqdIoi6nC1uVrBES4.webp', 'Clean whole chicken ready for roasting.', '2026-05-02 10:36:33', '2026-05-08 07:37:02'),
(21, 7, 13, 12, 19, 'Chicken Wings Family Pack', NULL, 5.95, 1, 'retail', 19, 74, '2026-05-03 04:32:00', 0, '/storage/items/JvOxYjJO6hWaTenA9bDNA0cxIZBlWKZ3G5rGc7WE.webp', 'Family-size wings pack for grilling or frying.', '2026-05-02 10:36:33', '2026-05-08 07:39:02'),
(23, 7, 14, 14, 20, 'Beef Cubes', NULL, 9.80, 1, 'retail', 17, 66, '2026-05-06 04:32:00', 0, '/storage/items/C45zCGjLkJE8rB9Ticv2vTUZk3WPeQCjtlp94cE9.jpg', 'Fresh beef cubes cut for stews and skillet dishes.', '2026-05-02 10:36:33', '2026-05-08 07:37:20'),
(37, 7, 17, 16, 13, 'Gentle Face Wash', NULL, 5.75, 1, 'retail', 9, 58, '2026-05-05 04:32:00', 0, '/storage/items/GN7erOrdgMHf5ylrgvpsLvFP9txBfjlnQn0iExzT.webp', 'Daily cleanser with a soft fresh scent.', '2026-05-02 10:36:33', '2026-05-08 07:41:16'),
(40, 7, 18, 17, 16, 'Wireless Earbuds', NULL, 24.90, 1, 'retail', 5, 62, '2026-05-04 04:32:00', 0, '/storage/items/vdaQn6w1FxlFqbF0yA8d7PqlKSQmt0CkGydjln2r.webp', 'Compact wireless earbuds with charging case.', '2026-05-02 10:36:33', '2026-05-08 07:40:10'),
(41, 7, 18, 17, 16, 'USB-C Fast Charger', NULL, 12.40, 1, 'retail', 8, 53, '2026-05-03 04:32:00', 0, '/storage/items/CO8YIy6gEQ88GoJCFUjAlq89Z9hLOF9uzfVch371.jpg', 'Reliable fast charger for phones and tablets.', '2026-05-02 10:36:33', '2026-05-08 07:40:57'),
(44, 8, 20, NULL, NULL, 'Lebanese Burger', NULL, 5.00, 1, 'food', 0, 0, NULL, 0, '/storage/items/dn4I5g8awQ9RXiJnlnLIz1DNBXEz5TTc88u6EMqn.jpg', NULL, '2026-05-02 16:12:16', '2026-05-02 16:12:16'),
(45, 8, 21, NULL, 25, 'BoomBoom', NULL, 1.00, 1, 'retail', 0, 0, NULL, 0, '/storage/items/OajzEpBW833U93OCVpG9X9SuBh5oJwocspd930RR.webp', NULL, '2026-05-02 16:13:42', '2026-05-02 16:34:20'),
(51, 9, 25, 20, 29, 'Chicken Rice Bowl', NULL, 11.50, 1, 'food', 31, 144, '2026-05-08 01:32:01', 0, '/storage/demo/categories/ready-to-eat.svg', 'Herbed chicken, saffron rice, pickled cabbage, and yogurt sauce.', '2026-05-08 04:30:47', '2026-05-08 04:32:01'),
(52, 9, 25, 20, 29, 'Roasted Veggie Bowl', NULL, 9.75, 1, 'food', 19, 88, '2026-05-08 01:32:01', 0, '/storage/demo/categories/ready-to-eat.svg', 'Seasonal vegetables, lentils, tahini, herbs, and toasted seeds.', '2026-05-08 04:30:47', '2026-05-08 04:32:01'),
(53, 9, 27, 20, 28, 'Artisan Sourdough', NULL, 5.20, 1, 'retail', 14, 69, '2026-05-08 01:32:01', 0, '/storage/demo/categories/bakery.svg', 'Naturally leavened sourdough baked fresh for same-day delivery.', '2026-05-08 04:30:47', '2026-05-08 04:32:01'),
(54, 9, 26, 20, 27, 'Weeknight Pasta Kit', NULL, 13.90, 1, 'retail', 22, 96, '2026-05-08 01:32:01', 0, '/storage/demo/categories/grocery.svg', 'Pasta, tomato sugo, parmesan, basil oil, and simple prep card.', '2026-05-08 04:30:47', '2026-05-08 04:32:01'),
(55, 9, 26, 20, 27, 'Cold Brew Bottle', NULL, 4.10, 1, 'retail', 16, 75, '2026-05-08 01:32:01', 0, '/storage/demo/categories/grocery.svg', 'Smooth bottled cold brew for grab-and-go shoppers.', '2026-05-08 04:30:47', '2026-05-08 04:32:01');

-- --------------------------------------------------------

--
-- Table structure for table `item_option_groups`
--

CREATE TABLE `item_option_groups` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `item_id` bigint(20) UNSIGNED NOT NULL,
  `group_id` bigint(20) UNSIGNED NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `jobs`
--

CREATE TABLE `jobs` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `queue` varchar(255) NOT NULL,
  `payload` longtext NOT NULL,
  `attempts` tinyint(3) UNSIGNED NOT NULL,
  `reserved_at` int(10) UNSIGNED DEFAULT NULL,
  `available_at` int(10) UNSIGNED NOT NULL,
  `created_at` int(10) UNSIGNED NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `job_batches`
--

CREATE TABLE `job_batches` (
  `id` varchar(255) NOT NULL,
  `name` varchar(255) NOT NULL,
  `total_jobs` int(11) NOT NULL,
  `pending_jobs` int(11) NOT NULL,
  `failed_jobs` int(11) NOT NULL,
  `failed_job_ids` longtext NOT NULL,
  `options` mediumtext DEFAULT NULL,
  `cancelled_at` int(11) DEFAULT NULL,
  `created_at` int(11) NOT NULL,
  `finished_at` int(11) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `marketplace_categories`
--

CREATE TABLE `marketplace_categories` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `restaurant_id` bigint(20) UNSIGNED DEFAULT NULL,
  `is_global` tinyint(1) NOT NULL DEFAULT 0,
  `parent_id` bigint(20) UNSIGNED DEFAULT NULL,
  `name` varchar(255) NOT NULL,
  `slug` varchar(255) NOT NULL,
  `image_path` varchar(255) DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `sort_order` int(10) UNSIGNED NOT NULL DEFAULT 0,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `marketplace_categories`
--

INSERT INTO `marketplace_categories` (`id`, `restaurant_id`, `is_global`, `parent_id`, `name`, `slug`, `image_path`, `is_active`, `sort_order`, `created_at`, `updated_at`) VALUES
(11, NULL, 0, NULL, 'Groceries', 'groceries', 'marketplace-categories/8trzXurJ9SIV2p4ibDf76qyBP0AZz9sSm9vfzHLy.jpg', 1, 0, '2026-05-01 14:43:22', '2026-05-01 14:43:22'),
(12, NULL, 0, 11, 'Meat&Fish', 'meatfish', 'marketplace-categories/xVj4SrAJuL0LxnEH5r77T5ZH1UJ9u0vIDtRxn5nV.jpg', 1, 0, '2026-05-01 15:06:27', '2026-05-01 15:06:27'),
(13, NULL, 1, NULL, 'Beauty', 'beauty', '/storage/marketplace-categories/MAU0TFTZeIkiVJ2ehlBeR1Wn4X8ngAG6syFmpeBO.webp', 1, 20, '2026-05-01 15:08:31', '2026-05-08 08:19:06'),
(14, NULL, 0, NULL, 'Toys & Games', 'toys-games', 'marketplace-categories/alObCMMkz6pGvOlAYyv1YDclGly119s9iyAr6YCm.webp', 1, 2, '2026-05-01 15:10:37', '2026-05-01 15:10:37'),
(15, NULL, 1, NULL, 'Grocery', 'grocery', '/storage/marketplace-categories/kZeNoXAlIobDajz4jlOXec9iP6maRGt8I0d9fDWH.jpg', 1, 10, '2026-05-02 10:36:33', '2026-05-08 08:18:10'),
(16, NULL, 1, NULL, 'Electronics', 'electronics', '/storage/marketplace-categories/WE3vX3v5ulybPY7ZVeOnl1VP89FvphdyqZJnuwQ7.webp', 1, 30, '2026-05-02 10:36:33', '2026-05-08 08:21:47'),
(17, NULL, 1, 15, 'Fruits & Vegetables', 'fruits-vegetables', '/storage/marketplace-categories/8jsYZNkDRr2Vz3PTyDhuazgXX8MUxu2jNvmg5IeX.webp', 1, 10, '2026-05-02 10:36:33', '2026-05-08 08:18:30'),
(18, NULL, 1, 15, 'Meat & Fish', 'meat-fish', '/storage/marketplace-categories/JtLMqFthW0bFXyPMFsQeiYymXv0tmzHPhctzrpGt.jpg', 1, 20, '2026-05-02 10:36:33', '2026-05-08 08:20:06'),
(19, NULL, 1, 18, 'Fresh Chicken', 'fresh-chicken', '/storage/marketplace-categories/iIca5E46cQNXH9guEr6XdVLZ4HBZKE0x3YXSYnso.webp', 1, 10, '2026-05-02 10:36:33', '2026-05-08 08:18:41'),
(20, NULL, 1, 18, 'Fresh Meat', 'fresh-meat', '/storage/marketplace-categories/H1EhAQYma3zKMh5LTlwxHIzpPyaIzxPcNt1aNQ2U.jpg', 1, 20, '2026-05-02 10:36:33', '2026-05-08 08:22:23'),
(21, NULL, 1, 18, 'Fresh Fish', 'fresh-fish', '/storage/marketplace-categories/DTs7tEc85bYDWOPjQdWoGfU2wQvkjXDjc5Y7eQMD.jpg', 1, 30, '2026-05-02 10:36:33', '2026-05-08 08:21:06'),
(22, NULL, 1, 18, 'Frozen Chicken', 'frozen-chicken', '/storage/marketplace-categories/6cdAvNV6JldyZtLx5jcFVKSaA7lFG0QlhXYZejQZ.jpg', 1, 40, '2026-05-02 10:36:33', '2026-05-08 08:20:53'),
(23, NULL, 1, 18, 'Frozen Beef', 'frozen-beef', '/storage/marketplace-categories/nGTtC5xEzf6xZfAmnS5yhYlYhJ6VlYYzFFxkQ4hb.jpg', 1, 50, '2026-05-02 10:36:33', '2026-05-08 08:19:30'),
(24, 8, 0, NULL, 'Top Product', 'top-product', 'marketplace-categories/7OAi1AtTLzhAjEBJFQgn5wHwEvnXrcLcYvKsWjf9.png', 1, 0, '2026-05-02 14:05:30', '2026-05-02 14:05:30'),
(25, 8, 0, 15, 'Energy Drinks', 'energy-drinks', 'marketplace-categories/0ZShcH2wuuZxHmQ72fDhaFk2wIMvK5srcVonfnUq.jpg', 1, 0, '2026-05-02 16:33:52', '2026-05-02 16:33:52'),
(26, NULL, 1, NULL, 'Restaurants', 'restaurants', '/storage/marketplace-categories/bWCQfNYAPcWPqwbng8WTWyU0eVOAVSwTUxXsdQaT.jpg', 1, 5, '2026-05-08 04:30:47', '2026-05-08 08:17:51'),
(27, NULL, 1, 15, 'Pantry', 'pantry', '/storage/marketplace-categories/uPFj5LU3wQm9anvYYYK1KLa4fmIuaKF8YX4pdraJ.webp', 1, 15, '2026-05-08 04:30:47', '2026-05-08 08:21:31'),
(28, NULL, 1, 15, 'Bakery', 'bakery', '/storage/marketplace-categories/4Xo2Up8mA5GCywcQIWWx0F3JFPGbgBZTbzZYKzB7.jpg', 1, 18, '2026-05-08 04:30:47', '2026-05-08 08:23:40'),
(29, NULL, 1, 26, 'Ready to Eat', 'ready-to-eat', '/storage/marketplace-categories/H4DHgmPMXDQTOSAs8oPIb4kXznD9UNtkNzHEkota.jpg', 1, 20, '2026-05-08 04:30:47', '2026-05-08 08:17:27');

-- --------------------------------------------------------

--
-- Table structure for table `marketplace_category_overrides`
--

CREATE TABLE `marketplace_category_overrides` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `category_id` bigint(20) UNSIGNED NOT NULL,
  `restaurant_id` bigint(20) UNSIGNED NOT NULL,
  `image_path` varchar(255) NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `marketplace_category_overrides`
--

INSERT INTO `marketplace_category_overrides` (`id`, `category_id`, `restaurant_id`, `image_path`, `created_at`, `updated_at`) VALUES
(1, 15, 7, 'marketplace-categories/PPurfvhzEyS4E0rS7BDjoEmlAHlhOkKc9iKIsyO3.jpg', '2026-05-02 14:04:58', '2026-05-02 14:04:58');

-- --------------------------------------------------------

--
-- Table structure for table `marketplace_promotions`
--

CREATE TABLE `marketplace_promotions` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `restaurant_id` bigint(20) UNSIGNED NOT NULL,
  `title` varchar(255) NOT NULL,
  `type` varchar(20) NOT NULL,
  `value` decimal(10,2) NOT NULL,
  `applies_to` varchar(20) NOT NULL,
  `item_id` bigint(20) UNSIGNED DEFAULT NULL,
  `marketplace_category_id` bigint(20) UNSIGNED DEFAULT NULL,
  `brand_id` bigint(20) UNSIGNED DEFAULT NULL,
  `starts_at` datetime DEFAULT NULL,
  `ends_at` datetime DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `sort_order` int(10) UNSIGNED NOT NULL DEFAULT 0,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `marketplace_promotions`
--

INSERT INTO `marketplace_promotions` (`id`, `restaurant_id`, `title`, `type`, `value`, `applies_to`, `item_id`, `marketplace_category_id`, `brand_id`, `starts_at`, `ends_at`, `is_active`, `sort_order`, `created_at`, `updated_at`) VALUES
(1, 7, '20% Off Fresh Chicken', 'percentage', 20.00, 'category', NULL, 19, NULL, '2026-05-07 07:32:00', '2026-06-08 07:32:00', 1, 10, '2026-05-02 10:36:33', '2026-05-08 04:32:00'),
(2, 7, '$2 Off Salmon Fillet', 'fixed', 2.00, 'item', NULL, NULL, NULL, '2026-05-07 07:32:00', '2026-06-08 07:32:00', 1, 20, '2026-05-02 10:36:33', '2026-05-08 04:32:00'),
(3, 7, '10% Off Bella Care', 'percentage', 10.00, 'brand', NULL, NULL, 16, '2026-05-07 07:32:00', '2026-06-08 07:32:00', 1, 30, '2026-05-02 10:36:33', '2026-05-08 04:32:00');

-- --------------------------------------------------------

--
-- Table structure for table `migrations`
--

CREATE TABLE `migrations` (
  `id` int(10) UNSIGNED NOT NULL,
  `migration` varchar(255) NOT NULL,
  `batch` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `migrations`
--

INSERT INTO `migrations` (`id`, `migration`, `batch`) VALUES
(1, '0001_01_01_000000_create_users_table', 1),
(2, '0001_01_01_000001_create_cache_table', 1),
(3, '0001_01_01_000002_create_jobs_table', 1),
(4, '2026_04_06_113210_create_settings_table', 1),
(5, '2026_04_06_133013_create_restaurants_table', 1),
(6, '2026_04_06_133138_add_restaurant_id_to_settings_table', 1),
(7, '2026_04_06_134910_create_personal_access_tokens_table', 1),
(8, '2026_04_06_134938_add_restaurant_id_and_role_to_users_table', 1),
(9, '2026_04_06_140955_create_orders_table', 1),
(10, '2026_04_06_141010_create_order_items_table', 1),
(11, '2026_04_06_220000_align_legacy_order_columns_with_snake_case', 1),
(12, '2026_04_06_222752_create_categories_table', 1),
(13, '2026_04_07_165600_create_items_table', 1),
(14, '2026_04_10_182907_add_price_and_subtotal_to_order_items_table', 1),
(15, '2026_04_13_011249_create_option_groups_table', 1),
(16, '2026_04_13_011252_create_options_table', 1),
(17, '2026_04_13_011253_create_item_option_groups_table', 1),
(18, '2026_04_13_011253_create_order_item_options_table', 1),
(19, '2026_04_13_183013_add_monty_pay_to_settings_table', 1),
(20, '2026_04_13_220117_create_payment_methods_table', 1),
(21, '2026_04_15_104008_create_stories_table', 1),
(22, '2026_04_15_143931_harden_payment_methods_table', 1),
(23, '2026_04_15_150007_stabilize_order_items_table', 1),
(24, '2026_04_15_155014_create_customers_table', 1),
(25, '2026_04_15_155016_add_customer_id_to_orders_table', 1),
(26, '2026_04_15_162442_add_tags_to_customers_table', 1),
(27, '2026_04_15_183034_create_payment_transactions_table', 1),
(28, '2026_04_15_204211_add_montypay_fields_to_settings_table', 1),
(29, '2026_04_16_112317_add_customer_id_to_orders_table', 1),
(30, '2026_04_16_142151_sync_customer_stats_columns', 1),
(31, '2026_04_16_195356_add_sort_order_to_items_table', 1),
(32, '2026_04_16_233023_add_admin_fields_to_restaurants_table', 1),
(33, '2026_04_18_000001_create_platform_settings_table', 1),
(34, '2026_04_18_000002_extend_platform_settings_for_customization', 1),
(35, '2026_04_18_000003_add_media_and_system_settings', 1),
(36, '2026_04_18_000004_add_menu_theme_fields_to_restaurants', 1),
(37, '2026_04_19_000001_backfill_menu_template_from_legacy_menu_theme', 1),
(38, '2026_04_19_000002_extend_platform_settings_for_website_builder', 1),
(39, '2026_04_19_000003_create_plans_table', 1),
(40, '2026_04_19_000004_create_subscriptions_table', 1),
(41, '2026_04_19_000005_add_admin_restaurant_stats_visibility_to_platform_settings', 1),
(42, '2026_04_19_000006_extend_subscriptions_for_stripe_lifecycle', 1),
(43, '2026_04_19_000007_add_stripe_connect_and_billing_fields', 1),
(44, '2026_04_19_000008_create_stripe_webhook_events_table', 1),
(45, '2026_04_20_000001_add_group_name_to_order_item_options_table', 1),
(46, '2026_04_20_000002_add_pos_fields_to_orders_table', 1),
(47, '2026_04_20_000003_add_currency_fields_to_settings_table', 1),
(48, '2026_04_20_000004_add_pos_receipt_fields_to_settings_table', 1),
(49, '2026_04_20_000006_add_business_mode_to_restaurants_table', 1),
(50, '2026_04_20_000007_create_promo_codes_table', 1),
(51, '2026_04_21_000001_add_promo_fields_to_orders_table', 1),
(52, '2026_04_21_000002_add_marketplace_flags_to_restaurants_table', 1),
(53, '2026_04_20_000001_create_addresses_table', 2),
(54, '2026_04_21_120000_add_phone_number_to_addresses_table', 2),
(55, '2026_04_21_200000_add_store_lat_lng_to_restaurants_table', 2),
(56, '2026_04_21_220000_add_delivery_zones_to_settings_table', 2),
(57, '2026_04_22_000001_add_public_marketplace_fields_to_platform_settings_table', 2),
(58, '2026_04_22_100000_add_user_id_and_customer_email_to_orders_table', 2),
(59, '2026_04_23_000001_add_delivery_address_snapshot_fields_to_orders_table', 2),
(60, '2026_04_23_000001_add_phone_to_users_table', 2),
(61, '2026_04_23_120000_add_store_type_fields_to_restaurants_table', 2),
(62, '2026_04_24_000001_add_delivery_pricing_fields_to_settings_table', 2),
(63, '2026_04_24_120000_add_delivery_ops_fields_to_orders', 2),
(64, '2026_04_25_000001_add_barcode_to_items_table', 2),
(65, '2026_04_25_000001_add_platform_delivery_pricing_control_to_platform_settings_table', 2),
(66, '2026_04_25_100000_driver_accounts_and_order_assignment', 2),
(67, '2026_04_26_120000_add_current_lat_lng_to_users_table', 2),
(68, '2026_04_27_100000_driver_earnings_and_order_snapshots', 2),
(69, '2026_04_28_100000_add_delivered_at_to_orders_table', 2),
(70, '2026_04_30_000001_add_driver_assignment_response_to_orders_table', 2),
(71, '2026_04_30_200000_add_approval_status_to_restaurants_table', 3),
(72, '2026_04_22_120000_ensure_plans_table_has_features_column', 4),
(73, '2026_04_30_100000_add_feature_overrides_to_restaurants_table', 4),
(74, '2026_04_23_000001_add_maintenance_fields_to_platform_settings_table', 5),
(75, '2026_04_25_000002_add_public_marketplace_promo_banners_to_platform_settings_table', 6),
(76, '2026_04_25_000003_add_discover_categories_and_sections_to_platform_settings_table', 6),
(77, '2026_04_26_000001_add_map_picker_fields_to_settings_table', 7),
(78, '2026_04_26_000002_add_map_picker_fields_to_platform_settings_table', 7),
(79, '2026_05_01_000001_add_vat_fields_to_settings_and_orders_tables', 7),
(80, '2026_04_28_180000_add_discount_type_and_value_to_orders_table', 8),
(81, '2026_04_28_200000_create_restaurant_tables_table', 9),
(82, '2026_04_28_200100_create_table_sessions_table', 10),
(83, '2026_04_29_200000_add_marketplace_listing_fields_to_restaurants_table', 11),
(84, '2026_04_29_200001_create_reviews_table', 12),
(85, '2026_04_29_200002_add_rating_to_restaurants_table', 12),
(86, '2026_05_02_000001_harden_reviews_order_fk_contract', 12),
(87, '2026_05_01_120000_add_order_access_token_to_orders_table', 13),
(88, '2026_05_01_130000_create_brands_table_and_add_brand_id_to_items_table', 14),
(89, '2026_05_02_120000_create_marketplace_categories_table_and_add_marketplace_category_id_to_items', 15),
(90, '2026_05_02_130000_add_image_path_and_indexes_to_marketplace_categories_table', 16),
(91, '2026_05_02_140000_add_is_global_to_marketplace_categories_table', 17),
(92, '2026_05_02_150000_create_store_banners_table', 18),
(93, '2026_05_01_000001_create_store_sections_table', 19),
(94, '2026_05_01_180000_upgrade_store_sections_for_dynamic_homepage_blocks', 20),
(95, '2026_05_02_090000_add_store_section_id_to_store_banners_table', 21),
(96, '2026_05_02_160000_create_marketplace_promotions_table', 22),
(97, '2026_05_02_170000_add_ranking_fields_to_items_table', 22),
(98, '2026_05_02_180000_add_commission_percentage_to_restaurants_table', 22),
(99, '2026_05_02_190000_create_marketplace_category_overrides_table', 23),
(100, '2026_05_02_200000_add_item_kind_to_items_table', 24),
(101, '2026_05_03_000000_normalize_localhost_media_urls', 25);

-- --------------------------------------------------------

--
-- Table structure for table `options`
--

CREATE TABLE `options` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `group_id` bigint(20) UNSIGNED NOT NULL,
  `name` varchar(255) NOT NULL,
  `price` decimal(8,2) NOT NULL DEFAULT 0.00,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `option_groups`
--

CREATE TABLE `option_groups` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `restaurant_id` bigint(20) UNSIGNED NOT NULL,
  `name` varchar(255) NOT NULL,
  `is_required` tinyint(1) NOT NULL DEFAULT 0,
  `min_select` int(11) NOT NULL DEFAULT 0,
  `max_select` int(11) NOT NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `orders`
--

CREATE TABLE `orders` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `restaurant_id` bigint(20) UNSIGNED NOT NULL,
  `user_id` bigint(20) UNSIGNED DEFAULT NULL,
  `customer_id` bigint(20) UNSIGNED DEFAULT NULL,
  `order_number` varchar(255) NOT NULL,
  `order_access_token` varchar(64) DEFAULT NULL,
  `customer_name` varchar(255) DEFAULT NULL,
  `customer_phone` varchar(255) DEFAULT NULL,
  `customer_email` varchar(255) DEFAULT NULL,
  `customer_address` text DEFAULT NULL,
  `delivery_type` enum('table','pickup','delivery') NOT NULL DEFAULT 'table',
  `payment_method` enum('cash','whish_money','card') NOT NULL DEFAULT 'cash',
  `payment_status` enum('unpaid','pending','paid','failed') NOT NULL DEFAULT 'unpaid',
  `status` enum('pending','confirmed','preparing','ready','ready_for_delivery','out_for_delivery','delivered','completed','cancelled') NOT NULL DEFAULT 'pending',
  `source` varchar(32) DEFAULT NULL,
  `served_by_user_id` bigint(20) UNSIGNED DEFAULT NULL,
  `table_number` varchar(255) DEFAULT NULL,
  `notes` text DEFAULT NULL,
  `promo_code` varchar(64) DEFAULT NULL,
  `discount_type` varchar(20) NOT NULL DEFAULT 'fixed',
  `discount_value` decimal(12,2) NOT NULL DEFAULT 0.00,
  `discount_amount` decimal(18,2) NOT NULL DEFAULT 0.00,
  `subtotal` decimal(10,2) NOT NULL DEFAULT 0.00,
  `delivery_fee` decimal(10,2) NOT NULL DEFAULT 0.00,
  `vat_enabled` tinyint(1) NOT NULL DEFAULT 0,
  `vat_label` varchar(120) DEFAULT NULL,
  `vat_percentage` decimal(6,4) NOT NULL DEFAULT 0.0000,
  `vat_amount` decimal(12,2) NOT NULL DEFAULT 0.00,
  `subtotal_before_vat` decimal(12,2) DEFAULT NULL,
  `total_before_vat` decimal(12,2) DEFAULT NULL,
  `vat_included_in_prices` tinyint(1) NOT NULL DEFAULT 0,
  `total` decimal(10,2) NOT NULL DEFAULT 0.00,
  `cash_received` decimal(10,2) DEFAULT NULL,
  `cash_change` decimal(10,2) DEFAULT NULL,
  `placed_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `delivery_address_id` bigint(20) UNSIGNED DEFAULT NULL,
  `delivery_address_line` varchar(255) DEFAULT NULL,
  `delivery_city` varchar(255) DEFAULT NULL,
  `delivery_lat` decimal(10,7) DEFAULT NULL,
  `delivery_lng` decimal(10,7) DEFAULT NULL,
  `delivery_building` varchar(255) DEFAULT NULL,
  `delivery_floor` varchar(255) DEFAULT NULL,
  `delivery_note` text DEFAULT NULL,
  `assigned_driver_name` varchar(120) DEFAULT NULL,
  `assigned_driver_phone` varchar(40) DEFAULT NULL,
  `assigned_driver_user_id` bigint(20) UNSIGNED DEFAULT NULL,
  `driver_earning_amount` decimal(10,2) DEFAULT NULL,
  `driver_earning_mode_used` varchar(20) DEFAULT NULL,
  `delivered_at` datetime DEFAULT NULL,
  `driver_assignment_status` varchar(32) DEFAULT NULL,
  `driver_assignment_expires_at` datetime DEFAULT NULL,
  `reassign_excluded_driver_user_id` bigint(20) UNSIGNED DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `orders`
--

INSERT INTO `orders` (`id`, `restaurant_id`, `user_id`, `customer_id`, `order_number`, `order_access_token`, `customer_name`, `customer_phone`, `customer_email`, `customer_address`, `delivery_type`, `payment_method`, `payment_status`, `status`, `source`, `served_by_user_id`, `table_number`, `notes`, `promo_code`, `discount_type`, `discount_value`, `discount_amount`, `subtotal`, `delivery_fee`, `vat_enabled`, `vat_label`, `vat_percentage`, `vat_amount`, `subtotal_before_vat`, `total_before_vat`, `vat_included_in_prices`, `total`, `cash_received`, `cash_change`, `placed_at`, `created_at`, `updated_at`, `delivery_address_id`, `delivery_address_line`, `delivery_city`, `delivery_lat`, `delivery_lng`, `delivery_building`, `delivery_floor`, `delivery_note`, `assigned_driver_name`, `assigned_driver_phone`, `assigned_driver_user_id`, `driver_earning_amount`, `driver_earning_mode_used`, `delivered_at`, `driver_assignment_status`, `driver_assignment_expires_at`, `reassign_excluded_driver_user_id`) VALUES
(2, 1, 5, 2, 'OSD-20260423-UWTJIA', 'b133764b3de51e34f743f43e21bd3f9a90df4d4fb4395055c94a681377439f93', 'guest', '76601523', NULL, 'beirut', 'delivery', 'cash', 'paid', 'completed', NULL, NULL, NULL, NULL, NULL, 'fixed', 0.00, 0.00, 7.00, 0.00, 0, NULL, 0.0000, 0.00, NULL, NULL, 0, 7.00, NULL, NULL, NULL, '2026-04-23 13:54:51', '2026-04-23 13:56:17', NULL, NULL, NULL, 33.8835330, 35.5040890, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2026-04-23 16:55:57', NULL, NULL, NULL),
(3, 1, NULL, NULL, 'OSD-20260424-OSGPIX', '0f51eeb387b36bccfae489d71edc1233302ec53b35db69beec74f3f208891e7d', NULL, NULL, NULL, NULL, 'table', 'cash', 'paid', 'completed', 'pos', 1, 'POS-1', NULL, NULL, 'fixed', 0.00, 0.00, 7.00, 0.00, 0, NULL, 0.0000, 0.00, NULL, NULL, 0, 7.00, 7.00, 0.00, NULL, '2026-04-24 18:56:29', '2026-04-24 18:56:29', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(4, 1, NULL, NULL, 'OSD-20260425-SAWZFG', '601b50c79a323e5fc4bcb04f20325ad50d67491842f8a27a4802416defeda4c6', NULL, NULL, NULL, NULL, 'table', 'cash', 'paid', 'completed', 'pos', 1, 'POS-1', NULL, NULL, 'fixed', 0.00, 0.00, 21.00, 0.00, 0, NULL, 0.0000, 0.00, NULL, NULL, 0, 21.00, 30.00, 9.00, NULL, '2026-04-25 05:39:56', '2026-04-25 05:39:56', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(5, 1, NULL, NULL, 'OSD-20260425-LHBUUR', '50312c35bcda082f0bd13ca58d339eaea2048cbd0b545de6423de71cdf02c543', NULL, NULL, NULL, NULL, 'table', 'cash', 'paid', 'completed', 'pos', 1, 'POS', NULL, NULL, 'fixed', 0.00, 0.00, 7.00, 0.00, 0, NULL, 0.0000, 0.00, NULL, NULL, 0, 7.00, 7.00, 0.00, NULL, '2026-04-25 05:59:21', '2026-04-25 05:59:21', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(6, 1, NULL, NULL, 'OSD-20260425-5UDN5A', 'addd54bfafb6ab69339415aa1ff267458729409f00caefcc946c72c05ab47a23', NULL, NULL, NULL, NULL, 'table', 'cash', 'paid', 'completed', 'pos', 1, 'POS', NULL, NULL, 'fixed', 0.00, 0.00, 7.00, 0.00, 0, NULL, 0.0000, 0.00, NULL, NULL, 0, 7.00, 7.00, 0.00, NULL, '2026-04-25 06:01:21', '2026-04-25 06:01:21', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(7, 1, NULL, NULL, 'OSD-20260425-X7WG3H', '00b4070805ac585c52c63ba0b9a325e6508c67de9530850172f9d8800b30b6fc', NULL, NULL, NULL, NULL, 'table', 'cash', 'paid', 'completed', 'pos', 1, 'POS', NULL, NULL, 'fixed', 0.00, 0.00, 7.00, 0.00, 0, NULL, 0.0000, 0.00, NULL, NULL, 0, 7.00, 7.00, 0.00, NULL, '2026-04-25 06:30:10', '2026-04-25 06:30:10', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(8, 1, NULL, NULL, 'OSD-20260425-RNPHRN', 'a15c886b3338f807bb79ba18fdfe0457c37986e8db66b892eee652b5b180aec9', NULL, NULL, NULL, NULL, 'table', 'cash', 'unpaid', 'confirmed', 'pos', 1, 'T1', 'Order mode: dine_in', NULL, 'fixed', 0.00, 0.00, 7.00, 0.00, 0, NULL, 0.0000, 0.00, NULL, NULL, 0, 7.00, NULL, NULL, NULL, '2026-04-25 06:50:27', '2026-04-25 06:50:27', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(9, 1, NULL, NULL, 'OSD-20260425-STROEB', 'b7d0e0187adea333452a72b509b8301f72a51cd1b51eeaba206fe36ce7cdbecc', NULL, NULL, NULL, NULL, 'table', 'cash', 'paid', 'completed', 'pos', 1, 'POS', 'Order mode: counter', NULL, 'fixed', 0.00, 0.00, 7.00, 0.00, 0, NULL, 0.0000, 0.00, NULL, NULL, 0, 7.00, 7.00, 0.00, NULL, '2026-04-25 06:51:16', '2026-04-25 06:51:16', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(10, 1, NULL, NULL, 'OSD-20260425-CWQ6W6', '7c142382302f8b3d230cdd3f617d38adb12651c1f68bca8835cafd9b2143cd28', NULL, NULL, NULL, NULL, 'table', 'cash', 'paid', 'completed', 'pos', 1, 'POS', 'Order mode: counter', NULL, 'fixed', 0.00, 0.00, 7.00, 0.00, 0, NULL, 0.0000, 0.00, NULL, NULL, 0, 7.00, 7.00, 0.00, NULL, '2026-04-25 06:57:40', '2026-04-25 06:57:40', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(12, 1, NULL, 2, 'OSD-20260425-IIJWFT', '2c52c6555e8ae8fe32d56915204209206737a015e496f15d1d7f84b001758021', 'Imad Al Deen Adnan Sinno', '76601523', NULL, 'Beirut', 'delivery', 'cash', 'unpaid', 'delivered', 'qr_public', NULL, NULL, NULL, NULL, 'fixed', 0.00, 0.00, 7.00, 0.00, 0, NULL, 0.0000, 0.00, NULL, NULL, 0, 7.00, NULL, NULL, NULL, '2026-04-25 15:26:29', '2026-04-25 15:28:16', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Imad', '76601523', 6, 0.00, 'fixed', '2026-04-25 18:27:19', 'accepted', NULL, NULL),
(13, 1, NULL, 2, 'OSD-20260425-DH7AOL', 'e261c672cb2b754bdfad5f3f5e2ed32a9bca303bd5181af2049d69bbd19d1125', 'Imad Al Deen Adnan Sinno', '76601523', NULL, 'Beirut', 'delivery', 'cash', 'paid', 'completed', 'qr_public', NULL, NULL, NULL, NULL, 'fixed', 0.00, 0.00, 7.00, 0.00, 0, NULL, 0.0000, 0.00, NULL, NULL, 0, 7.00, NULL, NULL, NULL, '2026-04-25 15:29:23', '2026-04-25 15:30:51', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Imad', '76601523', 6, 0.00, 'fixed', '2026-04-25 18:30:21', 'accepted', NULL, NULL),
(14, 1, NULL, 2, 'OSD-20260425-5EG0WU', 'e7a379d8d93f7d1379b1ff2994f6274f0b8080b2f6b3b44edf2b75d76336affd', 'Imad Al Deen Adnan Sinno', '76601523', NULL, 'Beirut', 'delivery', 'cash', 'paid', 'completed', 'qr_public', NULL, NULL, NULL, NULL, 'fixed', 0.00, 0.00, 7.00, 0.00, 0, NULL, 0.0000, 0.00, NULL, NULL, 0, 7.00, NULL, NULL, NULL, '2026-04-25 15:42:52', '2026-04-25 15:44:05', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Imad', '76601523', 6, 0.00, 'fixed', '2026-04-25 18:43:58', 'accepted', NULL, NULL),
(15, 1, NULL, 2, 'OSD-20260425-B5UZNX', '7fbce92a993eba9fc448a0e5a9222c86ea627300a7d4f6ef33edd755ea1a5db5', 'Imad Al Deen Adnan Sinno', '76601523', NULL, 'Beirut', 'delivery', 'cash', 'unpaid', 'cancelled', 'qr_public', NULL, NULL, NULL, NULL, 'fixed', 0.00, 0.00, 7.00, 0.00, 0, NULL, 0.0000, 0.00, NULL, NULL, 0, 7.00, NULL, NULL, NULL, '2026-04-25 15:45:43', '2026-04-25 15:46:47', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'timeout', NULL, 6),
(16, 1, NULL, 2, 'OSD-20260425-5N6UD0', 'ac499c3327890d2e455a3f0107495fffcf05d98cdbcbb88c213f408b25277535', 'Imad Al Deen Adnan Sinno', '76601523', NULL, 'Beirut', 'delivery', 'cash', 'unpaid', 'completed', 'qr_public', NULL, NULL, NULL, NULL, 'fixed', 0.00, 0.00, 7.00, 1.00, 0, NULL, 0.0000, 0.00, NULL, NULL, 0, 8.00, NULL, NULL, NULL, '2026-04-25 16:13:23', '2026-04-25 16:50:44', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Imad', '76601523', 6, 1.00, 'fixed', NULL, 'accepted', NULL, NULL),
(17, 1, 7, 2, 'OSD-20260425-NLKACH', '573b3b614aff938bdae05b07816a449f6986bea87a1bba38eb9e003652bb80e5', 'imad', '76601523', NULL, 'beirut', 'delivery', 'cash', 'paid', 'delivered', 'qr_public', NULL, NULL, NULL, NULL, 'fixed', 0.00, 0.00, 7.00, 2.85, 0, NULL, 0.0000, 0.00, NULL, NULL, 0, 9.85, NULL, NULL, NULL, '2026-04-25 18:57:39', '2026-04-26 06:07:02', NULL, 'Beirut', NULL, 33.8835435, 35.5041526, 'c1', '8', '33', 'Imad', '76601523', 6, 1.00, 'fixed', '2026-04-26 09:07:02', 'accepted', NULL, NULL),
(18, 1, 7, 2, 'OSD-20260426-1UC0EL', 'c163611c643ffcc34be30cdfea08d6f98fc3e351e04b1a90009fe4d199e4f7a4', 'imad', '76601523', NULL, 'Beirut, c1, 8', 'delivery', 'cash', 'paid', 'completed', 'qr_public', NULL, NULL, NULL, NULL, 'fixed', 0.00, 0.00, 7.00, 2.86, 0, NULL, 0.0000, 0.00, NULL, NULL, 0, 9.86, NULL, NULL, NULL, '2026-04-26 06:17:43', '2026-04-26 06:35:45', NULL, 'Beirut', NULL, 33.8834434, 35.5041761, 'c1', '8', '33', 'Imad', '76601523', 6, 1.00, 'fixed', '2026-04-26 09:18:45', 'accepted', NULL, NULL),
(19, 1, 7, 2, 'OSD-20260426-1886HM', '960e483f924aaf64ca048c40ee45f8c377696530e94333a64c3dfd4a76538d3d', 'Imadsinno', '76601523', NULL, 'Beirut, Beirut, Center fawaz, 8', 'delivery', 'cash', 'paid', 'completed', 'qr_public', NULL, NULL, NULL, NULL, 'fixed', 0.00, 0.00, 7.00, 2.86, 0, NULL, 0.0000, 0.00, NULL, NULL, 0, 9.86, NULL, NULL, NULL, '2026-04-26 06:36:51', '2026-04-26 06:38:58', NULL, 'Beirut', 'Beirut', 33.8835838, 35.5042385, 'Center fawaz', '8', NULL, 'Imad', '76601523', 6, 1.00, 'fixed', '2026-04-26 09:38:10', 'accepted', NULL, NULL),
(20, 1, NULL, 3, 'OSD-20260426-S2UBV0', '7302b45726e4fdb14d6d621c410f7f9ec71a226b4ecb97da38b49b1f64fd6dbc', 'imad', '76601555', NULL, 'sheri3 Barbour, beirut, Bashabuilding, 8', 'delivery', 'cash', 'paid', 'delivered', 'qr_public', NULL, NULL, NULL, NULL, 'fixed', 0.00, 0.00, 7.00, 2.86, 0, NULL, 0.0000, 0.00, NULL, NULL, 0, 9.86, NULL, NULL, NULL, '2026-04-26 06:42:52', '2026-04-26 06:43:56', NULL, 'sheri3 Barbour', 'beirut', 33.8836018, 35.5042322, 'Bashabuilding', '8', 'Besideschool', 'Imad', '76601523', 6, 1.00, 'fixed', '2026-04-26 09:43:37', 'accepted', NULL, NULL),
(21, 1, NULL, 4, 'OSD-20260426-3Q8FMN', '6ce1ec0349162845baf136a722727eea5e405498b24d9db3c25b532fdcb1a0c7', 'Mohammad', '71174532', NULL, 'Nweiru, Beirut, Center fawaz, 8', 'delivery', 'cash', 'paid', 'delivered', 'qr_public', NULL, NULL, NULL, NULL, 'fixed', 0.00, 0.00, 7.00, 2.86, 0, NULL, 0.0000, 0.00, NULL, NULL, 0, 9.86, NULL, NULL, NULL, '2026-04-26 07:42:05', '2026-04-26 07:45:23', NULL, 'Nweiru', 'Beirut', 33.8835844, 35.5042410, 'Center fawaz', '8', NULL, 'Imad', '76601523', 6, 1.00, 'fixed', '2026-04-26 10:44:06', 'accepted', NULL, NULL),
(22, 1, NULL, NULL, 'OSD-20260426-SNZUZZ', '7836b39157c1731bd0f5f9e22fafb5338e41cb3d92b790d71f698b4086105065', NULL, NULL, NULL, NULL, 'table', 'cash', 'paid', 'completed', 'pos', 1, 'POS', 'Order mode: counter', NULL, 'fixed', 0.00, 0.00, 7.00, 0.00, 1, 'VAT', 11.0000, 0.69, 7.00, 7.00, 1, 7.00, 7.00, 0.00, NULL, '2026-04-26 15:52:08', '2026-04-26 15:52:08', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(23, 1, NULL, NULL, 'OSD-20260426-LN9JXZ', '456c39a8bdb2ef91fb472bbef79638d810dc288845534c26b80fb13aa659a5db', NULL, NULL, NULL, NULL, 'table', 'cash', 'paid', 'completed', 'pos', 1, 'POS', 'Order mode: counter', NULL, 'fixed', 0.00, 0.00, 7.00, 0.00, 1, 'VAT', 11.0000, 0.69, 7.00, 7.00, 1, 7.00, 7.00, 0.00, NULL, '2026-04-26 15:53:02', '2026-04-26 15:53:02', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(24, 1, NULL, 4, 'OSD-20260426-2ZYC4R', '8ada44144ff3ddcb1165a32411e85110968f8b04d3d9ec759dfcdf24d0b064a0', 'Mohammad', '71174532', NULL, 'Nweiru, Beirut, Center fawaz, 8', 'delivery', 'cash', 'paid', 'completed', 'pos', 1, NULL, 'Order mode: delivery', NULL, 'fixed', 0.00, 0.00, 7.00, 0.00, 1, 'VAT', 11.0000, 0.69, 7.00, 7.00, 1, 7.00, 7.00, 0.00, NULL, '2026-04-26 16:15:35', '2026-04-26 16:15:35', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(25, 1, NULL, 2, 'OSD-20260428-XNGDCI', '7bd9330427a7b11d4995595e3accc356396b3073a4822fe7e571613f4f977133', 'imadoo', '76601523', NULL, 'beirut, beirut, fawaz, 8', 'delivery', 'cash', 'paid', 'delivered', 'qr_public', NULL, NULL, NULL, NULL, 'fixed', 0.00, 0.00, 14.00, 2.85, 1, 'VAT', 11.0000, 1.39, 14.00, 16.85, 1, 16.85, NULL, NULL, NULL, '2026-04-28 10:47:51', '2026-04-28 10:48:52', NULL, 'beirut', 'beirut', 33.8835685, 35.5040453, 'fawaz', '8', 'nothing', NULL, NULL, NULL, 1.00, 'fixed', '2026-04-28 13:48:19', 'timeout', NULL, 6),
(26, 1, NULL, 2, 'OSD-20260428-NAKUQE', 'b9111b4b3998d14fe107604103335aaddd9c9012ebef33eec957d4a6a993cd5f', NULL, NULL, NULL, NULL, 'table', 'cash', 'unpaid', 'confirmed', 'pos', 1, 'T1', 'Order mode: dine_in', NULL, 'fixed', 0.00, 0.00, 7.00, 0.00, 1, 'VAT', 11.0000, 0.69, 7.00, 7.00, 1, 7.00, NULL, NULL, NULL, '2026-04-28 11:57:26', '2026-04-28 11:57:26', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(27, 1, NULL, NULL, 'OSD-20260428-34IAK6', '2be5fbce2aadaf980d4e6dc0880e4331e35fd48d135c67cef9190443ee4927fe', NULL, NULL, NULL, NULL, 'table', 'cash', 'paid', 'completed', 'pos', 1, 'POS', 'Order mode: counter', NULL, 'fixed', 0.00, 0.00, 7.00, 0.00, 1, 'VAT', 11.0000, 0.69, 7.00, 7.00, 1, 7.00, 7.00, 0.00, NULL, '2026-04-28 12:18:28', '2026-04-28 12:18:28', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(28, 1, NULL, NULL, 'OSD-20260428-DVVQOS', 'b264af3e45cb753816a09655643215bbabd561ba3d3cefd77f1b004d05317c05', NULL, NULL, NULL, NULL, 'table', 'cash', 'paid', 'completed', 'pos', 1, 'POS', 'Order mode: counter', NULL, 'fixed', 0.00, 0.00, 7.00, 0.00, 1, 'VAT', 11.0000, 0.69, 7.00, 7.00, 1, 7.00, 7.00, 0.00, NULL, '2026-04-28 12:20:25', '2026-04-28 12:20:25', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(29, 1, NULL, NULL, 'OSD-20260428-UL9Z2V', 'd581167a8a0db50e1ee628c9422f93ae4de317dc0cad8474ecd81fe02d40a3e5', NULL, NULL, NULL, NULL, 'table', 'cash', 'paid', 'completed', 'pos', 1, 'POS', 'Order mode: counter', NULL, 'fixed', 0.00, 0.00, 7.00, 0.00, 1, 'VAT', 11.0000, 0.69, 7.00, 7.00, 1, 7.00, 7.00, 0.00, NULL, '2026-04-28 12:21:34', '2026-04-28 12:21:34', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(30, 1, NULL, 2, 'OSD-20260428-MVJGHV', 'eece0de522f0c7f00c8db38fea62cfba9439da39f32d1c5060486f098864b845', 'imadoo', '76601523', NULL, 'beirut, beirut, fawaz, 8', 'delivery', 'cash', 'paid', 'completed', 'pos', 1, NULL, 'Order mode: delivery', NULL, 'fixed', 0.00, 0.00, 7.00, 0.00, 1, 'VAT', 11.0000, 0.69, 7.00, 7.00, 1, 7.00, 7.00, 0.00, NULL, '2026-04-28 12:24:15', '2026-04-28 12:24:15', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(31, 1, NULL, NULL, 'OSD-20260428-DHJHCC', 'a8c500ba389eaa7d30f89dfaccafbeba575d0dbf71a8e0ef3181327733f1c84f', NULL, NULL, NULL, NULL, 'table', 'cash', 'paid', 'completed', 'pos', 1, 'POS', 'Order mode: counter', NULL, 'fixed', 0.00, 0.00, 7.00, 0.00, 1, 'VAT', 11.0000, 0.69, 7.00, 7.00, 1, 7.00, 7.00, 0.00, NULL, '2026-04-28 12:31:53', '2026-04-28 12:31:53', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(32, 1, NULL, NULL, 'OSD-20260428-ZRELTU', 'd475ba2049884d75463ee54076ce8e5b8d876c0ece91afb1fb81eed2555a10fa', NULL, NULL, NULL, NULL, 'table', 'cash', 'paid', 'completed', 'pos', 1, 'POS', 'Order mode: counter', NULL, 'fixed', 0.00, 0.00, 7.00, 0.00, 1, 'VAT', 11.0000, 0.69, 7.00, 7.00, 1, 7.00, 7.00, 0.00, NULL, '2026-04-28 12:55:36', '2026-04-28 12:55:36', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(33, 1, NULL, NULL, 'OSD-20260428-MDPTFD', 'f06dc74f03aecfcb81c2f3f49472a6e854853349d8f61fccfbb2436e513dba2e', NULL, NULL, NULL, NULL, 'table', 'cash', 'paid', 'completed', 'pos', 1, 'T1', 'Order mode: dine_in', NULL, 'fixed', 0.00, 0.00, 14.00, 0.00, 1, 'VAT', 11.0000, 1.39, 14.00, 14.00, 1, 14.00, 14.00, 0.00, NULL, '2026-04-28 12:56:05', '2026-04-28 12:56:05', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(34, 1, NULL, NULL, 'OSD-20260428-U51GWD', '8521d918521b18460d16e43fb1cbf496d53bf69f92618847adfd970c5f70aa59', NULL, NULL, NULL, NULL, 'table', 'cash', 'unpaid', 'confirmed', 'pos', 1, 'POS', 'Order mode: counter', NULL, 'percent', 20.00, 1.40, 7.00, 0.00, 1, 'VAT', 11.0000, 0.55, 5.60, 5.60, 1, 5.60, NULL, NULL, NULL, '2026-04-28 14:26:35', '2026-04-28 14:26:35', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(35, 1, NULL, NULL, 'OSD-20260428-KPQKZM', '87a8995e4a42f1f1cf2d8dd81640365b8e651d4567bbb9527afa73c69bf6ba05', NULL, NULL, NULL, NULL, 'table', 'cash', 'paid', 'completed', 'pos', 1, 'POS', 'Order mode: counter', NULL, 'fixed', 0.00, 0.00, 7.00, 0.00, 1, 'VAT', 11.0000, 0.69, 7.00, 7.00, 1, 7.00, 7.00, 0.00, NULL, '2026-04-28 14:32:17', '2026-04-28 14:32:17', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(36, 1, NULL, NULL, '1001', '22d066120345a1a25d5ebf14e04baf025af56e38c25542d382fa7306fa5a99d4', NULL, NULL, NULL, NULL, 'table', 'cash', 'paid', 'completed', 'pos', 1, 'POS', 'Order mode: counter', NULL, 'fixed', 0.00, 0.00, 7.00, 0.00, 1, 'VAT', 11.0000, 0.69, 7.00, 7.00, 1, 7.00, 7.00, 0.00, NULL, '2026-04-28 14:36:42', '2026-04-28 14:36:42', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(37, 1, NULL, NULL, '1002', 'a544eb0130327c52d40186edfc45afa9eeef15634a747814e2e11e6a59185a79', NULL, NULL, NULL, NULL, 'table', 'cash', 'paid', 'completed', 'pos', 1, 'POS', 'Order mode: counter', NULL, 'fixed', 0.00, 0.00, 14.00, 0.00, 1, 'VAT', 11.0000, 1.39, 14.00, 14.00, 1, 14.00, 14.00, 0.00, NULL, '2026-04-28 14:42:20', '2026-04-28 14:42:20', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(38, 1, NULL, NULL, '1003', '26957122b7ddac45bd2af38321b615d25257770ac98bb67f09cc5f9b81cb46e0', NULL, NULL, NULL, NULL, 'table', 'cash', 'paid', 'completed', 'pos', 1, 'T1', 'Order mode: dine_in', NULL, 'fixed', 0.00, 0.00, 42.00, 0.00, 1, 'VAT', 11.0000, 4.16, 42.00, 42.00, 1, 42.00, 42.00, 0.00, NULL, '2026-04-28 14:44:25', '2026-04-28 14:44:25', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(39, 1, NULL, NULL, '1004', '68f2d0d418727eb3fc86f9c7ec49a5066c05c1fa83b09e9dcc449fa9448e0bd1', NULL, NULL, NULL, NULL, 'table', 'cash', 'paid', 'completed', 'pos', 1, 'T2', NULL, NULL, 'fixed', 0.00, 0.00, 7.00, 0.00, 1, 'VAT', 11.0000, 0.69, 7.00, 7.00, 1, 7.00, 7.00, 0.00, NULL, '2026-04-28 14:55:01', '2026-04-28 14:55:01', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(40, 1, NULL, NULL, '1005', 'cd8a490a597204fc82ac4e3afc8ff41e1737654135957193739f6b6b64e9c7a4', NULL, NULL, NULL, NULL, 'table', 'cash', 'unpaid', 'confirmed', 'pos', 1, 'POS', 'Order mode: counter', NULL, 'fixed', 0.00, 0.00, 14.00, 0.00, 1, 'VAT', 11.0000, 1.39, 14.00, 14.00, 1, 14.00, NULL, NULL, NULL, '2026-04-28 14:55:20', '2026-04-28 14:55:20', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(41, 1, NULL, NULL, '1006', 'ff83af76913d0b63e831d1188f80d1cb18e8dc5344a839a3b9e1e5b5d63495e0', NULL, NULL, NULL, NULL, 'table', 'cash', 'paid', 'completed', 'pos', 1, 'POS', 'Order mode: counter', NULL, 'fixed', 0.00, 0.00, 7.00, 0.00, 1, 'VAT', 11.0000, 0.69, 7.00, 7.00, 1, 7.00, 7.00, 0.00, NULL, '2026-04-28 14:55:33', '2026-04-28 14:55:33', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(42, 1, NULL, 4, '1007', '841597935f6b3d6e1582343466b2f942329b12bd2afe2d2cbc228c519397ea32', 'Mohammad', '71174532', NULL, 'Nweiru, Beirut, Center fawaz, 8', 'delivery', 'cash', 'unpaid', 'confirmed', 'pos', 1, NULL, 'Order mode: delivery', NULL, 'fixed', 50.00, 21.00, 21.00, 0.00, 1, 'VAT', 11.0000, 0.00, 0.00, 0.00, 1, 0.00, NULL, NULL, NULL, '2026-04-28 14:58:22', '2026-04-28 14:58:22', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(43, 1, NULL, NULL, '1008', '3a799bb8041830dfcf497be5076e6a3a80761cb32837f696b24b856869e1f313', NULL, NULL, NULL, NULL, 'delivery', 'cash', 'unpaid', 'confirmed', 'pos', 1, NULL, 'Order mode: delivery', NULL, 'percent', 50.00, 17.50, 35.00, 0.00, 1, 'VAT', 11.0000, 1.73, 17.50, 17.50, 1, 17.50, NULL, NULL, NULL, '2026-04-28 14:58:53', '2026-04-28 14:58:53', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(44, 1, 1, 2, 'OSD-20260429-PJC2IR', 'f7acf4ad7059caab77b5e4e011a1010aac74188bde09c944f3df11c26bd7010b', 'imad sinno', '76601523', NULL, 'beirut, beirut, fawaz, 8', 'delivery', 'cash', 'unpaid', 'pending', 'qr_public', NULL, NULL, NULL, NULL, 'fixed', 0.00, 0.00, 7.00, 2.86, 1, 'VAT', 11.0000, 0.69, 7.00, 9.86, 1, 9.86, NULL, NULL, NULL, '2026-04-29 14:53:33', '2026-04-29 15:45:08', NULL, 'beirut', 'beirut', 33.8834965, 35.5041330, 'fawaz', '8', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'timeout', NULL, 6),
(45, 1, 1, 2, 'OSD-20260429-VM63ND', '021f824ed7b22fd473da3ed384bd8bd7153917aa78bd57bf78639fafc86f1d51', 'imad sinno', '76601523', NULL, 'beirut, beirut, fawaz, 8', 'delivery', 'cash', 'unpaid', 'pending', 'qr_public', NULL, NULL, NULL, NULL, 'fixed', 0.00, 0.00, 7.00, 2.86, 1, 'VAT', 11.0000, 0.69, 7.00, 9.86, 1, 9.86, NULL, NULL, NULL, '2026-04-29 16:48:01', '2026-04-29 16:57:24', NULL, 'beirut', 'beirut', 33.8834965, 35.5041330, 'fawaz', '8', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'timeout', NULL, 6),
(46, 1, 2, 2, 'OSD-20260429-NF1PRT', '4e16a84087b8c98bf08a1a01b8696058a40036b57ea76e324231938b4351df9f', 'imad sinno', '76601523', NULL, 'beirut, beirut, fawaz, 8', 'delivery', 'cash', 'unpaid', 'pending', 'qr_public', NULL, NULL, NULL, NULL, 'fixed', 0.00, 0.00, 7.00, 2.86, 1, 'VAT', 11.0000, 0.69, 7.00, 9.86, 1, 9.86, NULL, NULL, NULL, '2026-04-29 16:57:24', '2026-04-29 17:04:57', NULL, 'beirut', 'beirut', 33.8834965, 35.5041330, 'fawaz', '8', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'timeout', NULL, 6),
(47, 1, 1, 2, 'OSD-20260429-HF2HNH', '810efcef26f8033cdcb5b96a394842b1e88611171c032e4b27699f76fa8f35a9', 'imad sinno', '76601523', NULL, 'beirut, beirut, fawaz, 8', 'delivery', 'cash', 'unpaid', 'pending', 'qr_public', NULL, NULL, NULL, NULL, 'fixed', 0.00, 0.00, 7.00, 2.86, 1, 'VAT', 11.0000, 0.69, 7.00, 9.86, 1, 9.86, NULL, NULL, NULL, '2026-04-29 17:05:53', '2026-04-29 17:16:00', NULL, 'beirut', 'beirut', 33.8834965, 35.5041330, 'fawaz', '8', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'timeout', NULL, 6),
(48, 1, 2, 2, 'OSD-20260429-GYWKMV', '9de6f9d6ffdf51ad6caffa9d2142b15860c87e0343c0067f03c222541d2fb89c', 'imad sinno', '76601523', NULL, 'beirut, beirut, fawaz, 8', 'delivery', 'cash', 'unpaid', 'pending', 'qr_public', NULL, NULL, NULL, NULL, 'fixed', 0.00, 0.00, 7.00, 2.86, 1, 'VAT', 11.0000, 0.69, 7.00, 9.86, 1, 9.86, NULL, NULL, NULL, '2026-04-29 17:18:07', '2026-04-29 17:20:56', NULL, 'beirut', 'beirut', 33.8834965, 35.5041330, 'fawaz', '8', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'timeout', NULL, 6),
(49, 1, 2, 2, 'OSD-20260429-P1SDGT', 'ceb1db46be6db707701c20ff4c2a6884900ced5fedddcf9489f2db3a5b7aa331', 'imad sinno', '76601523', NULL, 'beirut, beirut, fawaz, 8', 'delivery', 'cash', 'unpaid', 'pending', 'qr_public', NULL, NULL, NULL, NULL, 'fixed', 0.00, 0.00, 7.00, 2.86, 1, 'VAT', 11.0000, 0.69, 7.00, 9.86, 1, 9.86, NULL, NULL, NULL, '2026-04-29 17:20:56', '2026-04-30 11:34:44', NULL, 'beirut', 'beirut', 33.8834965, 35.5041330, 'fawaz', '8', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'timeout', NULL, 6),
(50, 1, NULL, 2, 'OSD-20260430-WRQLEX', '84b59fe3810b204cfc0ad5684e332d89aa38854d19467c70d3602a9fb556e1a6', 'imadoo', '76601523', NULL, 'beirut, beirut, fawaz, 8', 'delivery', 'cash', 'unpaid', 'pending', 'qr_public', NULL, NULL, NULL, NULL, 'fixed', 0.00, 0.00, 7.00, 2.85, 1, 'VAT', 11.0000, 0.69, 7.00, 9.85, 1, 9.85, NULL, NULL, NULL, '2026-04-30 11:34:44', '2026-04-30 15:57:03', NULL, 'beirut', 'beirut', 33.8835685, 35.5040453, 'fawaz', '8', 'nothing', NULL, NULL, NULL, NULL, NULL, NULL, 'timeout', NULL, 6),
(82, 1, NULL, NULL, '1009', '943c0e6b838448cdf0c252303fe0fc6b1dd6cfc752fecfc31985bf98c9102c81', NULL, NULL, NULL, NULL, 'table', 'cash', 'paid', 'completed', 'pos', 1, 'POS', 'Order mode: counter', NULL, 'fixed', 0.00, 0.00, 14.00, 0.00, 1, 'VAT', 11.0000, 1.39, 14.00, 14.00, 1, 14.00, 14.00, 0.00, NULL, '2026-05-01 05:33:03', '2026-05-01 05:33:03', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(83, 1, NULL, NULL, '1010', '9c91de263a65a8ccc7b13ed66d02f41bca2704fe728f3a3178e0b61f368bed39', NULL, NULL, NULL, NULL, 'table', 'cash', 'paid', 'completed', 'pos', 1, 'POS', 'Order mode: counter', NULL, 'fixed', 0.00, 0.00, 7.00, 0.00, 1, 'VAT', 11.0000, 0.69, 7.00, 7.00, 1, 7.00, 7.00, 0.00, NULL, '2026-05-01 05:33:35', '2026-05-01 05:33:35', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(84, 1, 2, 2, 'OSD-20260501-HGHNVD', '16f7d8cbc94959716a285a89abd8e35f4f6e67359452a9c27846eeee40e91324', 'imad sinno', '76601523', NULL, 'beirut, beirut, fawaz, 8', 'delivery', 'cash', 'unpaid', 'pending', 'qr_public', NULL, NULL, NULL, NULL, 'fixed', 0.00, 0.00, 7.00, 2.86, 1, 'VAT', 11.0000, 0.69, 7.00, 9.86, 1, 9.86, NULL, NULL, NULL, '2026-05-01 06:35:52', '2026-05-01 06:38:16', NULL, 'beirut', 'beirut', 33.8834965, 35.5041330, 'fawaz', '8', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'timeout', NULL, 6),
(86, 1, 1, 2, 'OSD-20260501-V3S1FS', '00b48be9afc7bd489b8f2ed210af46a41a74c58d85795493fa2dd1f90e3bc8df', 'imad sinno', '76601523', NULL, 'beirut, beirut, fawaz, 8', 'delivery', 'cash', 'paid', 'delivered', 'qr_public', NULL, NULL, NULL, NULL, 'fixed', 0.00, 0.00, 7.00, 2.86, 1, 'VAT', 11.0000, 0.69, 7.00, 9.86, 1, 9.86, NULL, NULL, NULL, '2026-05-01 07:54:03', '2026-05-01 07:56:12', NULL, 'beirut', 'beirut', 33.8834965, 35.5041330, 'fawaz', '8', NULL, 'Imad', '76601523', 6, 1.00, 'fixed', '2026-05-01 10:55:40', 'accepted', NULL, NULL),
(87, 1, 8, 2, 'OSD-20260501-L5DSDN', '78dacdd2170e5f11e874cd2229fe6a46887b223b54ead0334f90d66117ae1437', 'imad sinno', '76601523', NULL, 'beirut, beirut, Fawaz, 8', 'delivery', 'cash', 'unpaid', 'pending', 'qr_public', NULL, NULL, NULL, NULL, 'fixed', 0.00, 0.00, 7.00, 2.86, 1, 'VAT', 11.0000, 0.69, 7.00, 9.86, 1, 9.86, NULL, NULL, NULL, '2026-05-01 08:00:55', '2026-05-01 08:01:56', NULL, 'beirut', 'beirut', 33.8836360, 35.5042604, 'Fawaz', '8', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'timeout', NULL, 6),
(88, 1, 8, 2, 'OSD-20260501-A7SQGD', '5f99e560300c789b7bcba9a5838ec5532c048cffaf0e9d5151847f986ce3bc31', 'imad sinno', '76601523', NULL, 'beirut, beirut, Fawaz, 8', 'delivery', 'cash', 'paid', 'delivered', 'qr_public', NULL, NULL, NULL, NULL, 'fixed', 0.00, 0.00, 49.00, 2.86, 1, 'VAT', 11.0000, 4.86, 49.00, 51.86, 1, 51.86, NULL, NULL, NULL, '2026-05-01 08:05:09', '2026-05-01 08:07:53', NULL, 'beirut', 'beirut', 33.8836360, 35.5042604, 'Fawaz', '8', NULL, 'Imad', '76601523', 6, 1.00, 'fixed', '2026-05-01 11:06:50', 'accepted', NULL, NULL),
(89, 1, 8, 2, 'OSD-20260501-EBDHKJ', '83f36eb1ff091ed7ee193a68fafb65b9333a3052d5a6cea7640fac25081fe570', 'imad sinno', '76601523', NULL, 'beirut, beirut, fawaz, 8', 'delivery', 'cash', 'unpaid', 'pending', 'qr_public', NULL, NULL, NULL, NULL, 'fixed', 0.00, 0.00, 7.00, 2.86, 1, 'VAT', 11.0000, 0.69, 7.00, 9.86, 1, 9.86, NULL, NULL, NULL, '2026-05-01 08:39:22', '2026-05-01 08:42:05', NULL, 'beirut', 'beirut', 33.8834965, 35.5041330, 'fawaz', '8', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'timeout', NULL, 6),
(90, 1, 8, 2, 'OSD-20260501-J3QOLC', '6795604f684767c9b6ef9900535ad0b92dbe0e4bae0584133892508f4a0fa763', 'imad sinno', '76601523', NULL, 'beirut, beirut, fawaz, 8', 'delivery', 'whish_money', 'paid', 'confirmed', 'qr_public', NULL, NULL, NULL, NULL, 'fixed', 0.00, 0.00, 7.00, 2.86, 1, 'VAT', 11.0000, 0.69, 7.00, 9.86, 1, 9.86, NULL, NULL, NULL, '2026-05-01 08:42:05', '2026-05-01 09:01:50', NULL, 'beirut', 'beirut', 33.8834965, 35.5041330, 'fawaz', '8', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'timeout', NULL, 6),
(94, 7, NULL, NULL, '1011', NULL, NULL, NULL, NULL, NULL, 'table', 'cash', 'paid', 'completed', 'pos', 11, 'POS', 'Order mode: counter', NULL, 'fixed', 0.00, 0.00, 4.05, 0.00, 0, 'VAT', 0.0000, 0.00, 4.05, 4.05, 0, 4.05, 4.05, 0.00, NULL, '2026-05-02 12:39:22', '2026-05-02 12:39:22', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(95, 7, NULL, 5, '1012', NULL, 'ahmad', '03123456', NULL, 'beirut', 'delivery', 'cash', 'paid', 'completed', 'pos', 11, NULL, 'Order mode: delivery', NULL, 'fixed', 0.00, 0.00, 12.35, 0.00, 0, 'VAT', 0.0000, 0.00, 12.35, 12.35, 0, 12.35, 12.35, 0.00, NULL, '2026-05-02 12:42:20', '2026-05-02 12:42:20', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(96, 7, NULL, NULL, '1013', NULL, NULL, NULL, NULL, NULL, 'delivery', 'cash', 'paid', 'completed', 'pos', 11, NULL, 'Order mode: delivery', NULL, 'fixed', 0.00, 0.00, 4.05, 0.00, 0, 'VAT', 0.0000, 0.00, 4.05, 4.05, 0, 4.05, 4.05, 0.00, NULL, '2026-05-02 12:47:38', '2026-05-02 12:47:38', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(97, 7, NULL, NULL, '1014', NULL, NULL, NULL, NULL, NULL, 'delivery', 'cash', 'paid', 'delivered', 'pos', 11, NULL, 'Order mode: delivery', NULL, 'fixed', 0.00, 0.00, 4.35, 0.00, 0, 'VAT', 0.0000, 0.00, 4.35, 4.35, 0, 4.35, 4.35, 0.00, NULL, '2026-05-02 12:47:56', '2026-05-02 17:14:47', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2026-05-02 20:14:47', NULL, NULL, NULL),
(98, 6, 10, 6, 'OSD-20260502-EQRZ5X', 'fe25044be5547aa26521ee0e05b8ffa1227cd7ddda7db60dea3600a6bb296cc3', 'imadoo', '76601523', NULL, 'beirut, beirut, fawaz, 8', 'delivery', 'cash', 'paid', 'delivered', 'qr_public', NULL, NULL, NULL, NULL, 'fixed', 0.00, 0.00, 18.98, 2.00, 0, 'VAT', 0.0000, 0.00, 18.98, 20.98, 0, 20.98, NULL, NULL, NULL, '2026-05-02 17:08:44', '2026-05-02 17:09:59', NULL, 'beirut', 'beirut', 33.8835685, 35.5040453, 'fawaz', '8', 'nothing', NULL, NULL, NULL, NULL, NULL, '2026-05-02 20:09:40', NULL, NULL, NULL),
(99, 7, 11, 7, 'OSD-20260502-EE7VKR', '879498f011fbc592acba6486fcc868555001e90d8975d806370e4bba653b5808', 'imadoo', '76601523', NULL, 'beirut, beirut, fawaz, 8', 'delivery', 'cash', 'unpaid', 'delivered', 'qr_public', NULL, NULL, NULL, NULL, 'fixed', 0.00, 0.00, 33.55, 0.00, 0, 'VAT', 0.0000, 0.00, 33.55, 33.55, 0, 33.55, NULL, NULL, NULL, '2026-05-02 17:14:02', '2026-05-02 17:16:17', NULL, 'beirut', 'beirut', 33.8835685, 35.5040453, 'fawaz', '8', 'nothing', NULL, NULL, NULL, NULL, NULL, '2026-05-02 20:16:17', NULL, NULL, NULL),
(100, 1, 11, 2, 'OSD-20260502-5EC8TR', '15baf880dea3a578f241f2fb89e2a22eb1ace2d8746b9bf824a14e3e0899b34b', 'imadoo', '76601523', NULL, 'beirut, beirut, fawaz, 8', 'delivery', 'cash', 'paid', 'delivered', 'qr_public', NULL, NULL, NULL, NULL, 'fixed', 0.00, 0.00, 11.30, 2.85, 1, 'VAT', 11.0000, 1.12, 11.30, 14.15, 1, 14.15, NULL, NULL, NULL, '2026-05-02 17:15:38', '2026-05-02 17:17:56', NULL, 'beirut', 'beirut', 33.8835685, 35.5040453, 'fawaz', '8', 'nothing', NULL, NULL, NULL, NULL, NULL, '2026-05-02 20:17:18', 'timeout', NULL, 6),
(101, 6, NULL, 6, 'OSD-20260504-QTJ6PX', 'c1870e0a83a9a27c77b3db8e26248b2a71a0cd10627776086fd15f579ad24af4', 'imadoo', '76601523', NULL, 'beirut, beirut, fawaz, 8', 'delivery', 'whish_money', 'paid', 'completed', 'qr_public', NULL, NULL, NULL, NULL, 'fixed', 0.00, 0.00, 18.98, 2.00, 0, 'VAT', 0.0000, 0.00, 18.98, 20.98, 0, 20.98, NULL, NULL, NULL, '2026-05-04 14:52:41', '2026-05-04 15:00:07', NULL, 'beirut', 'beirut', 33.8835685, 35.5040453, 'fawaz', '8', 'nothing', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(102, 6, 10, 6, 'OSD-20260504-XAC0Y9', '46017ef578800be8919db66901c36e3ba92cacd322fc64858a949a800b8b5b3f', 'imad sinno', '76601523', NULL, 'beirut, beirut, fawaz, 8', 'delivery', 'whish_money', 'paid', 'confirmed', 'qr_public', NULL, NULL, NULL, NULL, 'fixed', 0.00, 0.00, 0.99, 2.00, 0, 'VAT', 0.0000, 0.00, 0.99, 2.99, 0, 2.99, NULL, NULL, NULL, '2026-05-04 15:57:10', '2026-05-04 15:58:00', NULL, 'beirut', 'beirut', 33.8834045, 35.5040908, 'fawaz', '8', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(103, 6, NULL, NULL, '1015', NULL, NULL, NULL, NULL, NULL, 'table', 'cash', 'paid', 'completed', 'pos', 10, 'POS', 'Order mode: counter', NULL, 'fixed', 0.00, 0.00, 18.98, 0.00, 0, 'VAT', 0.0000, 0.00, 18.98, 18.98, 0, 18.98, 18.98, 0.00, NULL, '2026-05-04 16:27:36', '2026-05-04 16:27:36', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(104, 7, 10, 7, 'OSD-20260504-SJRYJ6', '81c921f049efd69eeb4c06ba0c317af3bf47e4f4d952e192172b785e35c12b8f', 'imad sinno', '76601523', NULL, 'beirut, beirut, fawaz, 8', 'delivery', 'cash', 'unpaid', 'pending', 'qr_public', NULL, NULL, NULL, NULL, 'fixed', 0.00, 0.00, 5.75, 0.00, 0, 'VAT', 0.0000, 0.00, 5.75, 5.75, 0, 5.75, NULL, NULL, NULL, '2026-05-04 16:31:25', '2026-05-04 16:31:25', NULL, 'beirut', 'beirut', 33.8834045, 35.5040908, 'fawaz', '8', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(105, 6, NULL, 8, 'DEMO-6-1001', 't1tOuRZRd1apj8itWj3DVfq2ilvzo4zjauOMqCh6', 'Maya Haddad', '03111222', 'maya@example.demo', 'Achrafieh, Beirut', 'delivery', 'cash', 'paid', 'preparing', 'public', NULL, NULL, 'Seeded public demo order.', NULL, 'fixed', 0.00, 0.00, 18.98, 2.50, 0, NULL, 0.0000, 0.00, NULL, NULL, 0, 21.48, NULL, NULL, NULL, '2026-05-07 10:32:01', '2026-05-08 02:32:01', NULL, 'Achrafieh, Beirut', 'Beirut', NULL, NULL, NULL, NULL, NULL, 'Nour Demo Driver', '03777888', 16, NULL, NULL, NULL, NULL, NULL, NULL),
(106, 6, NULL, 9, 'DEMO-6-1002', '76d7afyt1BIodiXMJGtBwS9NkBK8RxZi1w5RqLPz', 'Karim Nassar', '03222333', 'karim@example.demo', 'Hamra, Beirut', 'delivery', 'whish_money', 'pending', 'out_for_delivery', 'public', NULL, NULL, 'Seeded public demo order.', NULL, 'fixed', 0.00, 0.00, 20.97, 2.50, 0, NULL, 0.0000, 0.00, NULL, NULL, 0, 23.47, NULL, NULL, NULL, '2026-05-07 15:32:01', '2026-05-08 03:32:01', NULL, 'Hamra, Beirut', 'Beirut', NULL, NULL, NULL, NULL, NULL, 'Nour Demo Driver', '03777888', 16, NULL, NULL, NULL, 'accepted', NULL, NULL),
(107, 6, NULL, 10, 'DEMO-6-1003', 'Ffa3BnPw5xBBQfoCzn6vMpsNiPBWMXguN9BdkMmc', 'Lea Mansour', '03333444', 'lea@example.demo', 'Mar Mikhael, Beirut', 'pickup', 'cash', 'paid', 'delivered', 'pos', NULL, NULL, 'Seeded public demo order.', NULL, 'fixed', 0.00, 0.00, 21.96, 0.00, 0, NULL, 0.0000, 0.00, NULL, NULL, 0, 21.96, NULL, NULL, NULL, '2026-05-07 20:32:01', '2026-05-08 03:32:01', NULL, 'Mar Mikhael, Beirut', 'Beirut', NULL, NULL, NULL, NULL, NULL, 'Nour Demo Driver', '03777888', 16, NULL, NULL, '2026-05-08 02:32:01', NULL, NULL, NULL),
(108, 7, NULL, 11, 'DEMO-7-1001', 'qMOHfS8Icb2g9nXpaNM7uKCjMvscvFAd1trRZ6Uo', 'Maya Haddad', '03111222', 'maya@example.demo', 'Achrafieh, Beirut', 'delivery', 'cash', 'paid', 'preparing', 'public', NULL, NULL, 'Seeded public demo order.', NULL, 'fixed', 0.00, 0.00, 4.05, 2.50, 0, NULL, 0.0000, 0.00, NULL, NULL, 0, 6.55, NULL, NULL, NULL, '2026-05-07 10:32:02', '2026-05-08 02:32:02', NULL, 'Achrafieh, Beirut', 'Beirut', NULL, NULL, NULL, NULL, NULL, 'Nour Demo Driver', '03777888', 16, NULL, NULL, NULL, NULL, NULL, NULL),
(109, 7, NULL, 12, 'DEMO-7-1002', 'wHzsHX9TwNkU2nIbiqZiwEuXuQXTMAV9ofnltgHI', 'Karim Nassar', '03222333', 'karim@example.demo', 'Hamra, Beirut', 'delivery', 'whish_money', 'pending', 'out_for_delivery', 'public', NULL, NULL, 'Seeded public demo order.', NULL, 'fixed', 0.00, 0.00, 6.15, 2.50, 0, NULL, 0.0000, 0.00, NULL, NULL, 0, 8.65, NULL, NULL, NULL, '2026-05-07 15:32:02', '2026-05-08 03:32:02', NULL, 'Hamra, Beirut', 'Beirut', NULL, NULL, NULL, NULL, NULL, 'Nour Demo Driver', '03777888', 16, NULL, NULL, NULL, 'accepted', NULL, NULL),
(110, 7, NULL, 13, 'DEMO-7-1003', 'A8XOsd053XIqL2HPOUeKcYRkLdza9SjpZ1wncvp0', 'Lea Mansour', '03333444', 'lea@example.demo', 'Mar Mikhael, Beirut', 'pickup', 'cash', 'paid', 'delivered', 'pos', NULL, NULL, 'Seeded public demo order.', NULL, 'fixed', 0.00, 0.00, 10.75, 0.00, 0, NULL, 0.0000, 0.00, NULL, NULL, 0, 10.75, NULL, NULL, NULL, '2026-05-07 20:32:02', '2026-05-08 03:32:02', NULL, 'Mar Mikhael, Beirut', 'Beirut', NULL, NULL, NULL, NULL, NULL, 'Nour Demo Driver', '03777888', 16, NULL, NULL, '2026-05-08 02:32:02', NULL, NULL, NULL),
(111, 9, NULL, 14, 'DEMO-9-1001', 'VAxda0Oe75Cygew6AxEVQRSgsZnJzxtt7ylbURzx', 'Maya Haddad', '03111222', 'maya@example.demo', 'Achrafieh, Beirut', 'delivery', 'cash', 'paid', 'preparing', 'public', NULL, NULL, 'Seeded public demo order.', NULL, 'fixed', 0.00, 0.00, 21.25, 2.50, 0, NULL, 0.0000, 0.00, NULL, NULL, 0, 23.75, NULL, NULL, NULL, '2026-05-07 10:32:02', '2026-05-08 02:32:02', NULL, 'Achrafieh, Beirut', 'Beirut', NULL, NULL, NULL, NULL, NULL, 'Nour Demo Driver', '03777888', 16, NULL, NULL, NULL, NULL, NULL, NULL),
(112, 9, NULL, 15, 'DEMO-9-1002', '2rV6AiTfvva7cEyDnfqI9h1ACJlk8wABfl8aROw3', 'Karim Nassar', '03222333', 'karim@example.demo', 'Hamra, Beirut', 'delivery', 'whish_money', 'pending', 'out_for_delivery', 'public', NULL, NULL, 'Seeded public demo order.', NULL, 'fixed', 0.00, 0.00, 26.45, 2.50, 0, NULL, 0.0000, 0.00, NULL, NULL, 0, 28.95, NULL, NULL, NULL, '2026-05-07 15:32:02', '2026-05-08 03:32:02', NULL, 'Hamra, Beirut', 'Beirut', NULL, NULL, NULL, NULL, NULL, 'Nour Demo Driver', '03777888', 16, NULL, NULL, NULL, 'accepted', NULL, NULL),
(113, 9, NULL, 16, 'DEMO-9-1003', 'TdBWsOrd2znLinWrQk0Odv82wMxXS5745hNKcZ6b', 'Lea Mansour', '03333444', 'lea@example.demo', 'Mar Mikhael, Beirut', 'pickup', 'cash', 'paid', 'delivered', 'pos', NULL, NULL, 'Seeded public demo order.', NULL, 'fixed', 0.00, 0.00, 40.35, 0.00, 0, NULL, 0.0000, 0.00, NULL, NULL, 0, 40.35, NULL, NULL, NULL, '2026-05-07 20:32:02', '2026-05-08 03:32:02', NULL, 'Mar Mikhael, Beirut', 'Beirut', NULL, NULL, NULL, NULL, NULL, 'Nour Demo Driver', '03777888', 16, NULL, NULL, '2026-05-08 02:32:02', NULL, NULL, NULL);

-- --------------------------------------------------------

--
-- Table structure for table `order_items`
--

CREATE TABLE `order_items` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `order_id` bigint(20) UNSIGNED NOT NULL,
  `item_name` varchar(255) NOT NULL,
  `quantity` int(10) UNSIGNED NOT NULL DEFAULT 1,
  `price` decimal(10,2) NOT NULL DEFAULT 0.00,
  `subtotal` decimal(10,2) NOT NULL DEFAULT 0.00,
  `unit_price` decimal(10,2) DEFAULT NULL,
  `total_price` decimal(10,2) DEFAULT NULL,
  `notes` text DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `order_items`
--

INSERT INTO `order_items` (`id`, `order_id`, `item_name`, `quantity`, `price`, `subtotal`, `unit_price`, `total_price`, `notes`, `created_at`, `updated_at`) VALUES
(2, 2, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-23 13:54:51', '2026-04-23 13:54:51'),
(3, 3, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-24 18:56:29', '2026-04-24 18:56:29'),
(4, 4, 'Classic Burger', 3, 7.00, 0.00, 7.00, 21.00, NULL, '2026-04-25 05:39:56', '2026-04-25 05:39:56'),
(5, 5, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-25 05:59:21', '2026-04-25 05:59:21'),
(6, 6, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-25 06:01:21', '2026-04-25 06:01:21'),
(7, 7, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-25 06:30:10', '2026-04-25 06:30:10'),
(8, 8, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-25 06:50:27', '2026-04-25 06:50:27'),
(9, 9, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-25 06:51:16', '2026-04-25 06:51:16'),
(10, 10, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-25 06:57:40', '2026-04-25 06:57:40'),
(12, 12, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-25 15:26:29', '2026-04-25 15:26:29'),
(13, 13, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-25 15:29:23', '2026-04-25 15:29:23'),
(14, 14, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-25 15:42:52', '2026-04-25 15:42:52'),
(15, 15, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-25 15:45:43', '2026-04-25 15:45:43'),
(16, 16, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-25 16:13:23', '2026-04-25 16:13:23'),
(17, 17, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-25 18:57:39', '2026-04-25 18:57:39'),
(18, 18, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-26 06:17:43', '2026-04-26 06:17:43'),
(19, 19, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-26 06:36:51', '2026-04-26 06:36:51'),
(20, 20, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-26 06:42:52', '2026-04-26 06:42:52'),
(21, 21, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-26 07:42:06', '2026-04-26 07:42:06'),
(22, 22, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-26 15:52:08', '2026-04-26 15:52:08'),
(23, 23, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-26 15:53:02', '2026-04-26 15:53:02'),
(24, 24, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-26 16:15:35', '2026-04-26 16:15:35'),
(25, 25, 'Classic Burger', 2, 7.00, 0.00, 7.00, 14.00, NULL, '2026-04-28 10:47:51', '2026-04-28 10:47:51'),
(26, 26, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-28 11:57:26', '2026-04-28 11:57:26'),
(27, 27, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-28 12:18:28', '2026-04-28 12:18:28'),
(28, 28, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-28 12:20:25', '2026-04-28 12:20:25'),
(29, 29, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-28 12:21:34', '2026-04-28 12:21:34'),
(30, 30, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-28 12:24:15', '2026-04-28 12:24:15'),
(31, 31, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-28 12:31:53', '2026-04-28 12:31:53'),
(32, 32, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-28 12:55:36', '2026-04-28 12:55:36'),
(33, 33, 'Classic Burger', 2, 7.00, 0.00, 7.00, 14.00, NULL, '2026-04-28 12:56:05', '2026-04-28 12:56:05'),
(34, 34, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-28 14:26:35', '2026-04-28 14:26:35'),
(35, 35, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-28 14:32:17', '2026-04-28 14:32:17'),
(36, 36, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-28 14:36:42', '2026-04-28 14:36:42'),
(37, 37, 'Classic Burger', 2, 7.00, 0.00, 7.00, 14.00, NULL, '2026-04-28 14:42:20', '2026-04-28 14:42:20'),
(38, 38, 'Classic Burger', 6, 7.00, 0.00, 7.00, 42.00, NULL, '2026-04-28 14:44:25', '2026-04-28 14:44:25'),
(39, 39, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-28 14:55:01', '2026-04-28 14:55:01'),
(40, 40, 'Classic Burger', 2, 7.00, 0.00, 7.00, 14.00, NULL, '2026-04-28 14:55:20', '2026-04-28 14:55:20'),
(41, 41, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-28 14:55:33', '2026-04-28 14:55:33'),
(42, 42, 'Classic Burger', 3, 7.00, 0.00, 7.00, 21.00, NULL, '2026-04-28 14:58:22', '2026-04-28 14:58:22'),
(43, 43, 'Classic Burger', 5, 7.00, 0.00, 7.00, 35.00, NULL, '2026-04-28 14:58:53', '2026-04-28 14:58:53'),
(44, 44, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-29 14:53:33', '2026-04-29 14:53:33'),
(45, 45, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-29 16:48:01', '2026-04-29 16:48:01'),
(46, 46, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-29 16:57:24', '2026-04-29 16:57:24'),
(47, 47, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-29 17:05:53', '2026-04-29 17:05:53'),
(48, 48, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-29 17:18:07', '2026-04-29 17:18:07'),
(49, 49, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-29 17:20:56', '2026-04-29 17:20:56'),
(50, 50, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-04-30 11:34:44', '2026-04-30 11:34:44'),
(51, 82, 'Classic Burger', 2, 7.00, 0.00, 7.00, 14.00, NULL, '2026-05-01 05:33:03', '2026-05-01 05:33:03'),
(52, 83, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-05-01 05:33:35', '2026-05-01 05:33:35'),
(53, 84, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-05-01 06:35:52', '2026-05-01 06:35:52'),
(55, 86, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-05-01 07:54:03', '2026-05-01 07:54:03'),
(56, 87, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-05-01 08:00:55', '2026-05-01 08:00:55'),
(57, 88, 'Classic Burger', 7, 7.00, 0.00, 7.00, 49.00, NULL, '2026-05-01 08:05:09', '2026-05-01 08:05:09'),
(58, 89, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-05-01 08:39:22', '2026-05-01 08:39:22'),
(59, 90, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-05-01 08:42:05', '2026-05-01 08:42:05'),
(64, 94, 'Banana Bunch', 1, 1.80, 0.00, 1.80, 1.80, NULL, '2026-05-02 12:39:22', '2026-05-02 12:39:22'),
(65, 94, 'Cherry Tomatoes', 1, 2.25, 0.00, 2.25, 2.25, NULL, '2026-05-02 12:39:22', '2026-05-02 12:39:22'),
(66, 95, 'Cherry Tomatoes', 1, 2.25, 0.00, 2.25, 2.25, NULL, '2026-05-02 12:42:20', '2026-05-02 12:42:20'),
(67, 95, 'Baby Spinach', 1, 2.10, 0.00, 2.10, 2.10, NULL, '2026-05-02 12:42:20', '2026-05-02 12:42:20'),
(68, 95, 'Avocado Pack', 1, 4.60, 0.00, 4.60, 4.60, NULL, '2026-05-02 12:42:20', '2026-05-02 12:42:20'),
(69, 95, 'Sweet Oranges', 1, 3.40, 0.00, 3.40, 3.40, NULL, '2026-05-02 12:42:20', '2026-05-02 12:42:20'),
(70, 96, 'Banana Bunch', 1, 1.80, 0.00, 1.80, 1.80, NULL, '2026-05-02 12:47:38', '2026-05-02 12:47:38'),
(71, 96, 'Cherry Tomatoes', 1, 2.25, 0.00, 2.25, 2.25, NULL, '2026-05-02 12:47:38', '2026-05-02 12:47:38'),
(72, 97, 'Baby Spinach', 1, 2.10, 0.00, 2.10, 2.10, NULL, '2026-05-02 12:47:56', '2026-05-02 12:47:56'),
(73, 97, 'Cherry Tomatoes', 1, 2.25, 0.00, 2.25, 2.25, NULL, '2026-05-02 12:47:56', '2026-05-02 12:47:56'),
(74, 98, 'Classic Burger', 1, 8.99, 0.00, 8.99, 8.99, NULL, '2026-05-02 17:08:44', '2026-05-02 17:08:44'),
(75, 98, 'Cheese Burger', 1, 9.99, 0.00, 9.99, 9.99, NULL, '2026-05-02 17:08:44', '2026-05-02 17:08:44'),
(76, 99, 'Chicken Wings Family Pack', 1, 5.95, 0.00, 5.95, 5.95, NULL, '2026-05-02 17:14:02', '2026-05-02 17:14:02'),
(77, 99, 'Marinated Chicken Cubes', 1, 7.20, 0.00, 7.20, 7.20, NULL, '2026-05-02 17:14:02', '2026-05-02 17:14:02'),
(78, 99, 'Gentle Face Wash', 1, 5.75, 0.00, 5.75, 5.75, NULL, '2026-05-02 17:14:02', '2026-05-02 17:14:02'),
(79, 99, 'Chicken Breast Fillets', 1, 6.75, 0.00, 6.75, 6.75, NULL, '2026-05-02 17:14:02', '2026-05-02 17:14:02'),
(80, 99, 'Whole Chicken', 1, 7.90, 0.00, 7.90, 7.90, NULL, '2026-05-02 17:14:02', '2026-05-02 17:14:02'),
(81, 100, 'Classic Burger', 1, 7.00, 0.00, 7.00, 7.00, NULL, '2026-05-02 17:15:38', '2026-05-02 17:15:38'),
(82, 100, 'Fajita', 1, 4.30, 0.00, 4.30, 4.30, NULL, '2026-05-02 17:15:38', '2026-05-02 17:15:38'),
(83, 101, 'Classic Burger', 1, 8.99, 0.00, 8.99, 8.99, NULL, '2026-05-04 14:52:41', '2026-05-04 14:52:41'),
(84, 101, 'Cheese Burger', 1, 9.99, 0.00, 9.99, 9.99, NULL, '2026-05-04 14:52:41', '2026-05-04 14:52:41'),
(85, 102, 'Water', 1, 0.99, 0.00, 0.99, 0.99, NULL, '2026-05-04 15:57:10', '2026-05-04 15:57:10'),
(86, 103, 'Classic Burger', 1, 8.99, 0.00, 8.99, 8.99, NULL, '2026-05-04 16:27:36', '2026-05-04 16:27:36'),
(87, 103, 'Cheese Burger', 1, 9.99, 0.00, 9.99, 9.99, NULL, '2026-05-04 16:27:36', '2026-05-04 16:27:36'),
(88, 104, 'Gentle Face Wash', 1, 5.75, 0.00, 5.75, 5.75, NULL, '2026-05-04 16:31:25', '2026-05-04 16:31:25'),
(89, 105, 'Classic Burger', 1, 8.99, 0.00, 8.99, 8.99, NULL, '2026-05-08 04:32:01', '2026-05-08 04:32:01'),
(90, 105, 'Cheese Burger', 1, 9.99, 0.00, 9.99, 9.99, NULL, '2026-05-08 04:32:01', '2026-05-08 04:32:01'),
(91, 106, 'Classic Burger', 1, 8.99, 0.00, 8.99, 8.99, NULL, '2026-05-08 04:32:01', '2026-05-08 04:32:01'),
(92, 106, 'Cheese Burger', 1, 9.99, 0.00, 9.99, 9.99, NULL, '2026-05-08 04:32:01', '2026-05-08 04:32:01'),
(93, 106, 'Cola', 1, 1.99, 0.00, 1.99, 1.99, NULL, '2026-05-08 04:32:01', '2026-05-08 04:32:01'),
(94, 107, 'Classic Burger', 1, 8.99, 0.00, 8.99, 8.99, NULL, '2026-05-08 04:32:01', '2026-05-08 04:32:01'),
(95, 107, 'Cheese Burger', 1, 9.99, 0.00, 9.99, 9.99, NULL, '2026-05-08 04:32:01', '2026-05-08 04:32:01'),
(96, 107, 'Cola', 1, 1.99, 0.00, 1.99, 1.99, NULL, '2026-05-08 04:32:01', '2026-05-08 04:32:01'),
(97, 107, 'Water', 1, 0.99, 0.00, 0.99, 0.99, NULL, '2026-05-08 04:32:01', '2026-05-08 04:32:01'),
(98, 108, 'Banana Bunch', 1, 1.80, 0.00, 1.80, 1.80, NULL, '2026-05-08 04:32:02', '2026-05-08 04:32:02'),
(99, 108, 'Cherry Tomatoes', 1, 2.25, 0.00, 2.25, 2.25, NULL, '2026-05-08 04:32:02', '2026-05-08 04:32:02'),
(100, 109, 'Banana Bunch', 1, 1.80, 0.00, 1.80, 1.80, NULL, '2026-05-08 04:32:02', '2026-05-08 04:32:02'),
(101, 109, 'Cherry Tomatoes', 1, 2.25, 0.00, 2.25, 2.25, NULL, '2026-05-08 04:32:02', '2026-05-08 04:32:02'),
(102, 109, 'Baby Spinach', 1, 2.10, 0.00, 2.10, 2.10, NULL, '2026-05-08 04:32:02', '2026-05-08 04:32:02'),
(103, 110, 'Banana Bunch', 1, 1.80, 0.00, 1.80, 1.80, NULL, '2026-05-08 04:32:02', '2026-05-08 04:32:02'),
(104, 110, 'Cherry Tomatoes', 1, 2.25, 0.00, 2.25, 2.25, NULL, '2026-05-08 04:32:02', '2026-05-08 04:32:02'),
(105, 110, 'Baby Spinach', 1, 2.10, 0.00, 2.10, 2.10, NULL, '2026-05-08 04:32:02', '2026-05-08 04:32:02'),
(106, 110, 'Avocado Pack', 1, 4.60, 0.00, 4.60, 4.60, NULL, '2026-05-08 04:32:02', '2026-05-08 04:32:02'),
(107, 111, 'Chicken Rice Bowl', 1, 11.50, 0.00, 11.50, 11.50, NULL, '2026-05-08 04:32:02', '2026-05-08 04:32:02'),
(108, 111, 'Roasted Veggie Bowl', 1, 9.75, 0.00, 9.75, 9.75, NULL, '2026-05-08 04:32:02', '2026-05-08 04:32:02'),
(109, 112, 'Chicken Rice Bowl', 1, 11.50, 0.00, 11.50, 11.50, NULL, '2026-05-08 04:32:02', '2026-05-08 04:32:02'),
(110, 112, 'Roasted Veggie Bowl', 1, 9.75, 0.00, 9.75, 9.75, NULL, '2026-05-08 04:32:02', '2026-05-08 04:32:02'),
(111, 112, 'Artisan Sourdough', 1, 5.20, 0.00, 5.20, 5.20, NULL, '2026-05-08 04:32:02', '2026-05-08 04:32:02'),
(112, 113, 'Chicken Rice Bowl', 1, 11.50, 0.00, 11.50, 11.50, NULL, '2026-05-08 04:32:02', '2026-05-08 04:32:02'),
(113, 113, 'Roasted Veggie Bowl', 1, 9.75, 0.00, 9.75, 9.75, NULL, '2026-05-08 04:32:02', '2026-05-08 04:32:02'),
(114, 113, 'Artisan Sourdough', 1, 5.20, 0.00, 5.20, 5.20, NULL, '2026-05-08 04:32:02', '2026-05-08 04:32:02'),
(115, 113, 'Weeknight Pasta Kit', 1, 13.90, 0.00, 13.90, 13.90, NULL, '2026-05-08 04:32:02', '2026-05-08 04:32:02');

-- --------------------------------------------------------

--
-- Table structure for table `order_item_options`
--

CREATE TABLE `order_item_options` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `order_item_id` bigint(20) UNSIGNED NOT NULL,
  `option_name` varchar(255) NOT NULL,
  `group_name` varchar(255) DEFAULT NULL,
  `price` decimal(8,2) NOT NULL DEFAULT 0.00,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `password_reset_tokens`
--

CREATE TABLE `password_reset_tokens` (
  `email` varchar(255) NOT NULL,
  `token` varchar(255) NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `payment_methods`
--

CREATE TABLE `payment_methods` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `restaurant_id` bigint(20) UNSIGNED NOT NULL,
  `name` varchar(255) NOT NULL,
  `type` varchar(255) NOT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `phone` varchar(255) DEFAULT NULL,
  `account_name` varchar(255) DEFAULT NULL,
  `account_number` varchar(255) DEFAULT NULL,
  `instructions` text DEFAULT NULL,
  `payment_link` varchar(255) DEFAULT NULL,
  `config` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`config`)),
  `sort_order` int(11) NOT NULL DEFAULT 0,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `payment_methods`
--

INSERT INTO `payment_methods` (`id`, `restaurant_id`, `name`, `type`, `is_active`, `phone`, `account_name`, `account_number`, `instructions`, `payment_link`, `config`, `sort_order`, `created_at`, `updated_at`) VALUES
(1, 1, 'Cod', 'cod', 1, NULL, NULL, NULL, NULL, NULL, NULL, 0, '2026-05-01 08:41:06', '2026-05-01 08:41:06'),
(2, 1, 'Whish Money', 'whish_money', 1, '76601523', 'Beirut Bites', NULL, NULL, NULL, NULL, 0, '2026-05-01 08:41:28', '2026-05-01 08:41:28'),
(3, 6, 'Cash', 'cod', 1, NULL, NULL, NULL, 'Demo only: choose cash to complete the order without real payment.', NULL, NULL, 0, '2026-05-02 10:35:57', '2026-05-08 04:30:43'),
(4, 6, 'Whish Money', 'whish_money', 1, '03123456', 'Cedar Table Demo', 'WHISH-DEMO-001', 'Demo only: upload any safe image as proof. Do not send real money.', NULL, NULL, 0, '2026-05-02 10:35:57', '2026-05-08 04:30:43'),
(5, 6, 'Card', 'card', 0, NULL, NULL, NULL, 'Card payments are disabled in this public demo. Use cash or demo proof upload.', NULL, NULL, 0, '2026-05-02 10:35:57', '2026-05-08 04:30:43'),
(6, 7, 'Cash', 'cod', 1, NULL, NULL, NULL, 'Demo only: choose cash to complete checkout without real payment.', NULL, NULL, 0, '2026-05-02 10:35:57', '2026-05-08 04:30:44'),
(7, 7, 'Whish Money', 'whish_money', 1, '03999000', 'Urban Basket Demo', 'WHISH-FRESH-001', 'Demo only: upload any safe image as proof. Do not send real money.', NULL, NULL, 0, '2026-05-02 10:35:57', '2026-05-08 04:30:44'),
(8, 7, 'Card', 'card', 0, NULL, NULL, NULL, 'Card payments are disabled in this public demo. Use cash or demo proof upload.', NULL, NULL, 0, '2026-05-02 10:35:57', '2026-05-08 04:30:44'),
(9, 9, 'Cash', 'cod', 1, NULL, NULL, NULL, 'Demo only: choose cash to complete checkout without real payment.', NULL, NULL, 0, '2026-05-08 04:30:47', '2026-05-08 04:30:47'),
(10, 9, 'Whish Money', 'whish_money', 1, '03444555', 'Market Kitchen Demo', 'WHISH-MKT-001', 'Demo only: upload any safe image as proof. Do not send real money.', NULL, NULL, 0, '2026-05-08 04:30:47', '2026-05-08 04:30:47'),
(11, 9, 'Card', 'card', 0, NULL, NULL, NULL, 'Card payments are disabled in this public demo. Use cash or demo proof upload.', NULL, NULL, 0, '2026-05-08 04:30:47', '2026-05-08 04:30:47');

-- --------------------------------------------------------

--
-- Table structure for table `payment_transactions`
--

CREATE TABLE `payment_transactions` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `restaurant_id` bigint(20) UNSIGNED NOT NULL,
  `order_id` bigint(20) UNSIGNED NOT NULL,
  `payment_method` varchar(50) NOT NULL,
  `provider` varchar(100) DEFAULT NULL,
  `status` varchar(50) NOT NULL DEFAULT 'pending',
  `amount` decimal(10,2) NOT NULL DEFAULT 0.00,
  `currency` varchar(10) NOT NULL DEFAULT 'USD',
  `reference` varchar(255) DEFAULT NULL,
  `payment_link` text DEFAULT NULL,
  `proof_image` varchar(255) DEFAULT NULL,
  `proof_note` text DEFAULT NULL,
  `verified_at` timestamp NULL DEFAULT NULL,
  `meta` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`meta`)),
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `payment_transactions`
--

INSERT INTO `payment_transactions` (`id`, `restaurant_id`, `order_id`, `payment_method`, `provider`, `status`, `amount`, `currency`, `reference`, `payment_link`, `proof_image`, `proof_note`, `verified_at`, `meta`, `created_at`, `updated_at`) VALUES
(1, 1, 90, 'whish_money', 'whish_money', 'verified', 9.86, 'USD', '5555555', NULL, 'payment-proofs/mtbYQy9xGQ7LfEtzQCVf5kpAeeEOwJqYmPOqXI2o.jpg', 'done check your whish plese from 77', '2026-05-01 08:43:31', '{\"order_number\":\"OSD-20260501-J3QOLC\",\"restaurant_id\":1,\"proof_history\":[{\"image\":\"payment-proofs\\/mtbYQy9xGQ7LfEtzQCVf5kpAeeEOwJqYmPOqXI2o.jpg\",\"note\":\"done check your whish plese from 77\",\"reference\":\"5555555\",\"uploaded_at\":\"2026-05-01 11:42:35\"}],\"last_proof\":{\"image\":\"payment-proofs\\/mtbYQy9xGQ7LfEtzQCVf5kpAeeEOwJqYmPOqXI2o.jpg\",\"note\":\"done check your whish plese from 77\",\"reference\":\"5555555\",\"uploaded_at\":\"2026-05-01 11:42:35\"},\"status_history\":[{\"from\":\"pending\",\"to\":\"pending\",\"source\":\"proof_upload\",\"at\":\"2026-05-01 11:42:35\"},{\"from\":\"pending\",\"to\":\"verified\",\"source\":\"manual_verify\",\"at\":\"2026-05-01 11:43:31\"}],\"last_manual_action\":{\"action\":\"verify\",\"at\":\"2026-05-01 11:43:31\"}}', '2026-05-01 08:42:05', '2026-05-01 08:43:31'),
(5, 7, 94, 'cash', NULL, 'verified', 4.05, 'USD', NULL, NULL, NULL, NULL, NULL, NULL, '2026-05-02 12:39:22', '2026-05-02 12:39:22'),
(6, 7, 95, 'cash', NULL, 'verified', 12.35, 'USD', NULL, NULL, NULL, NULL, NULL, NULL, '2026-05-02 12:42:20', '2026-05-02 12:42:20'),
(7, 7, 96, 'cash', NULL, 'verified', 4.05, 'USD', NULL, NULL, NULL, NULL, NULL, NULL, '2026-05-02 12:47:38', '2026-05-02 12:47:38'),
(8, 7, 97, 'cash', NULL, 'verified', 4.35, 'USD', NULL, NULL, NULL, NULL, NULL, NULL, '2026-05-02 12:47:56', '2026-05-02 12:47:56'),
(9, 6, 101, 'whish_money', 'whish_money', 'verified', 20.98, 'USD', '222', NULL, '/storage/payment-proofs/iKQmCpQqrUmQrc6NUb0rogCOhbquMrTljDYKli4m.jpg', '222', '2026-05-04 14:53:45', '{\"order_number\":\"OSD-20260504-QTJ6PX\",\"restaurant_id\":6,\"proof_history\":[{\"image\":\"\\/storage\\/payment-proofs\\/iKQmCpQqrUmQrc6NUb0rogCOhbquMrTljDYKli4m.jpg\",\"note\":\"222\",\"reference\":\"222\",\"uploaded_at\":\"2026-05-04 17:52:57\"}],\"last_proof\":{\"image\":\"\\/storage\\/payment-proofs\\/iKQmCpQqrUmQrc6NUb0rogCOhbquMrTljDYKli4m.jpg\",\"note\":\"222\",\"reference\":\"222\",\"uploaded_at\":\"2026-05-04 17:52:57\"},\"status_history\":[{\"from\":\"pending\",\"to\":\"pending\",\"source\":\"proof_upload\",\"at\":\"2026-05-04 17:52:57\"},{\"from\":\"pending\",\"to\":\"verified\",\"source\":\"manual_verify\",\"at\":\"2026-05-04 17:53:45\"}],\"last_manual_action\":{\"action\":\"verify\",\"at\":\"2026-05-04 17:53:45\"}}', '2026-05-04 14:52:41', '2026-05-04 14:53:45'),
(10, 6, 102, 'whish_money', 'whish_money', 'verified', 2.99, 'USD', '11111', NULL, '/storage/payment-proofs/VOqMhRa5b6pcoYMQtIvk94S3aoHVZgqfYwizM7i9.jpg', '1111', '2026-05-04 15:58:00', '{\"order_number\":\"OSD-20260504-XAC0Y9\",\"restaurant_id\":6,\"proof_history\":[{\"image\":\"\\/storage\\/payment-proofs\\/VOqMhRa5b6pcoYMQtIvk94S3aoHVZgqfYwizM7i9.jpg\",\"note\":\"1111\",\"reference\":\"11111\",\"uploaded_at\":\"2026-05-04 18:57:26\"}],\"last_proof\":{\"image\":\"\\/storage\\/payment-proofs\\/VOqMhRa5b6pcoYMQtIvk94S3aoHVZgqfYwizM7i9.jpg\",\"note\":\"1111\",\"reference\":\"11111\",\"uploaded_at\":\"2026-05-04 18:57:26\"},\"status_history\":[{\"from\":\"pending\",\"to\":\"pending\",\"source\":\"proof_upload\",\"at\":\"2026-05-04 18:57:26\"},{\"from\":\"pending\",\"to\":\"verified\",\"source\":\"manual_verify\",\"at\":\"2026-05-04 18:58:00\"}],\"last_manual_action\":{\"action\":\"verify\",\"at\":\"2026-05-04 18:58:00\"}}', '2026-05-04 15:57:10', '2026-05-04 15:58:00'),
(11, 6, 103, 'cash', NULL, 'verified', 18.98, 'USD', NULL, NULL, NULL, NULL, NULL, NULL, '2026-05-04 16:27:36', '2026-05-04 16:27:36'),
(12, 6, 105, 'cash', 'demo', 'verified', 21.48, 'USD', 'DEMO-PAY-105', NULL, NULL, NULL, '2026-05-08 03:32:01', '{\"demo_mode\":true,\"instructions\":\"Public demo transaction. No live payment processor was used.\"}', '2026-05-08 04:32:01', '2026-05-08 04:32:01'),
(13, 6, 106, 'whish_money', 'demo', 'pending', 23.47, 'USD', 'DEMO-PAY-106', NULL, '/storage/demo/payments/demo-proof.svg', 'Demo proof only - no real money was sent.', NULL, '{\"demo_mode\":true,\"instructions\":\"Public demo transaction. No live payment processor was used.\"}', '2026-05-08 04:32:01', '2026-05-08 04:32:01'),
(14, 6, 107, 'cash', 'demo', 'verified', 21.96, 'USD', 'DEMO-PAY-107', NULL, NULL, NULL, '2026-05-08 03:32:01', '{\"demo_mode\":true,\"instructions\":\"Public demo transaction. No live payment processor was used.\"}', '2026-05-08 04:32:01', '2026-05-08 04:32:01'),
(15, 7, 108, 'cash', 'demo', 'verified', 6.55, 'USD', 'DEMO-PAY-108', NULL, NULL, NULL, '2026-05-08 03:32:02', '{\"demo_mode\":true,\"instructions\":\"Public demo transaction. No live payment processor was used.\"}', '2026-05-08 04:32:02', '2026-05-08 04:32:02'),
(16, 7, 109, 'whish_money', 'demo', 'pending', 8.65, 'USD', 'DEMO-PAY-109', NULL, '/storage/demo/payments/demo-proof.svg', 'Demo proof only - no real money was sent.', NULL, '{\"demo_mode\":true,\"instructions\":\"Public demo transaction. No live payment processor was used.\"}', '2026-05-08 04:32:02', '2026-05-08 04:32:02'),
(17, 7, 110, 'cash', 'demo', 'verified', 10.75, 'USD', 'DEMO-PAY-110', NULL, NULL, NULL, '2026-05-08 03:32:02', '{\"demo_mode\":true,\"instructions\":\"Public demo transaction. No live payment processor was used.\"}', '2026-05-08 04:32:02', '2026-05-08 04:32:02'),
(18, 9, 111, 'cash', 'demo', 'verified', 23.75, 'USD', 'DEMO-PAY-111', NULL, NULL, NULL, '2026-05-08 03:32:02', '{\"demo_mode\":true,\"instructions\":\"Public demo transaction. No live payment processor was used.\"}', '2026-05-08 04:32:02', '2026-05-08 04:32:02'),
(19, 9, 112, 'whish_money', 'demo', 'pending', 28.95, 'USD', 'DEMO-PAY-112', NULL, '/storage/demo/payments/demo-proof.svg', 'Demo proof only - no real money was sent.', NULL, '{\"demo_mode\":true,\"instructions\":\"Public demo transaction. No live payment processor was used.\"}', '2026-05-08 04:32:02', '2026-05-08 04:32:02'),
(20, 9, 113, 'cash', 'demo', 'verified', 40.35, 'USD', 'DEMO-PAY-113', NULL, NULL, NULL, '2026-05-08 03:32:02', '{\"demo_mode\":true,\"instructions\":\"Public demo transaction. No live payment processor was used.\"}', '2026-05-08 04:32:02', '2026-05-08 04:32:02');

-- --------------------------------------------------------

--
-- Table structure for table `personal_access_tokens`
--

CREATE TABLE `personal_access_tokens` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `tokenable_type` varchar(255) NOT NULL,
  `tokenable_id` bigint(20) UNSIGNED NOT NULL,
  `name` text NOT NULL,
  `token` varchar(64) NOT NULL,
  `abilities` text DEFAULT NULL,
  `last_used_at` timestamp NULL DEFAULT NULL,
  `expires_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `personal_access_tokens`
--

INSERT INTO `personal_access_tokens` (`id`, `tokenable_type`, `tokenable_id`, `name`, `token`, `abilities`, `last_used_at`, `expires_at`, `created_at`, `updated_at`) VALUES
(1, 'App\\Models\\User', 1, 'auth_token', 'fed91e013a3829f00db226691bb2d8046bb2fc589a52070d9ba8f9cfc7548b24', '[\"*\"]', NULL, NULL, '2026-04-22 14:12:45', '2026-04-22 14:12:45'),
(2, 'App\\Models\\User', 1, 'auth_token', '2a90dd073b4ea34a2c5680e107728578e2d40a2da5a868f06b78b90a2ec0a082', '[\"*\"]', NULL, NULL, '2026-04-22 14:12:49', '2026-04-22 14:12:49'),
(3, 'App\\Models\\User', 1, 'auth_token', '9cb3b3b048f5813d840ba3a5e6fd3edd2e14d986e2949903d69d777133ddbfeb', '[\"*\"]', NULL, NULL, '2026-04-22 14:12:52', '2026-04-22 14:12:52'),
(4, 'App\\Models\\User', 1, 'auth_token', '6ff7170e0d2d9725c47f6feed67c42ab86703badcfd40a04aac106808f73d225', '[\"*\"]', NULL, NULL, '2026-04-22 14:14:48', '2026-04-22 14:14:48'),
(5, 'App\\Models\\User', 1, 'auth_token', 'a4389470e925e1fbca114edb9035e76329a34295da689cb061e7381b90cc463a', '[\"*\"]', NULL, NULL, '2026-04-22 14:18:54', '2026-04-22 14:18:54'),
(6, 'App\\Models\\User', 1, 'auth_token', '5bfd8b0be8005a3c6cda525e690bd2b3663e116dc8dfa03aa2b85725abb45758', '[\"*\"]', NULL, NULL, '2026-04-22 14:20:46', '2026-04-22 14:20:46'),
(7, 'App\\Models\\User', 1, 'auth_token', '97cb3c990928132366f575b1e5995268f5638f4ae53f11ea91d893fe75a98779', '[\"*\"]', NULL, NULL, '2026-04-22 14:23:19', '2026-04-22 14:23:19'),
(8, 'App\\Models\\User', 1, 'auth_token', 'fea8e91a3d801d979918bf7adafee99aef53f3f0b62afd351ba11e240f1f2241', '[\"*\"]', NULL, NULL, '2026-04-22 14:25:20', '2026-04-22 14:25:20'),
(9, 'App\\Models\\User', 1, 'auth_token', 'f0ff2c25acbc1b6d27a4aafade796f05dfcc7944832ed4ba32f28105ef65e97a', '[\"*\"]', NULL, NULL, '2026-04-22 14:33:07', '2026-04-22 14:33:07'),
(12, 'App\\Models\\User', 2, 'auth_token', '1534926522296ac7585954d4a63eb43677ad879c664ee26bb8af8d683a689ef0', '[\"*\"]', '2026-04-23 05:17:52', NULL, '2026-04-22 15:15:24', '2026-04-23 05:17:52'),
(15, 'App\\Models\\User', 5, 'auth_token', 'f8183fea3549484222a8ea3c5129d10f6e6f96a5d156da6e90cab7f965bac687', '[\"*\"]', '2026-04-23 23:28:53', NULL, '2026-04-22 16:18:54', '2026-04-23 23:28:53'),
(16, 'App\\Models\\User', 2, 'auth_token', '8a8e8687facd659ddfeecdcc185b5396f56ae5cd59b218f558ec25a3656944c7', '[\"*\"]', '2026-04-23 11:34:53', NULL, '2026-04-23 11:29:18', '2026-04-23 11:34:53'),
(31, 'App\\Models\\User', 1, 'auth_token', '52224ed3675c9bc4aaaf5dd277f879b54aa1e29217870d4c7b3e6195c7ad1d70', '[\"*\"]', '2026-04-25 10:16:31', NULL, '2026-04-24 17:38:34', '2026-04-25 10:16:31'),
(32, 'App\\Models\\User', 1, 'auth_token', '2112d012a536b72c968b78a2317d44742c42d81e7b22b20ca5eed7dcf9d7da98', '[\"*\"]', '2026-04-26 16:41:50', NULL, '2026-04-25 15:16:52', '2026-04-26 16:41:50'),
(33, 'App\\Models\\User', 6, 'auth_token', '42dd485c9b766ad604d8a854bfd5f18274679d1caa3767e8a293cf3ecf89bf4f', '[\"*\"]', '2026-04-26 06:00:30', NULL, '2026-04-25 15:23:20', '2026-04-26 06:00:30'),
(38, 'App\\Models\\User', 7, 'auth_token', 'ff7a81355be4716b797c32791fd668ad3d3b0ff4bb848ff3e46493fed0c1cb91', '[\"*\"]', '2026-04-26 17:18:00', NULL, '2026-04-26 13:07:07', '2026-04-26 17:18:00'),
(50, 'App\\Models\\User', 1, 'auth_token', '406bfbbc05a663f63d5cc001d449d7b7bc9b7982d60d60645e61de857d99ee8b', '[\"*\"]', '2026-05-01 07:57:03', NULL, '2026-05-01 06:38:10', '2026-05-01 07:57:03'),
(51, 'App\\Models\\User', 6, 'auth_token', '77ab81caaaee40fcec1d734e1a3c59037ebc5544a3cce329e69eadb1aea4d308', '[\"*\"]', '2026-05-01 07:59:05', NULL, '2026-05-01 07:51:51', '2026-05-01 07:59:05'),
(53, 'App\\Models\\User', 1, 'auth_token', '2aff49d034ae854bfc729a03284d5e6c2a065329e14f96e84adcd9008412bc72', '[\"*\"]', '2026-05-01 08:23:40', NULL, '2026-05-01 07:57:20', '2026-05-01 08:23:40'),
(56, 'App\\Models\\User', 6, 'auth_token', '32868c9ec0d1a44131d7a69ba14a4d64ade001575706ddabb919ec8137bca896', '[\"*\"]', '2026-05-01 08:20:04', NULL, '2026-05-01 08:03:05', '2026-05-01 08:20:04'),
(57, 'App\\Models\\User', 8, 'auth_token', 'f2b6e59c7d736217d1baed6a8b08df33a426008c04636677a49750e387ac1e9d', '[\"*\"]', '2026-05-01 12:47:30', NULL, '2026-05-01 08:04:49', '2026-05-01 12:47:30'),
(60, 'App\\Models\\User', 8, 'auth_token', '8b43a941411dd9a8d927b23eadff296669a71b11e1dfdf611108d0ae8a8d6355', '[\"*\"]', '2026-05-01 09:02:24', NULL, '2026-05-01 08:38:34', '2026-05-01 09:02:24'),
(64, 'App\\Models\\User', 10, 'auth_token', '5c60627b386ea8132d813ebeb34b7f8d75802c6594ada07c6f5e641f40ca46c4', '[\"*\"]', '2026-05-02 10:48:03', NULL, '2026-05-02 10:44:24', '2026-05-02 10:48:03'),
(67, 'App\\Models\\User', 12, 'auth_token', 'e215d7abadf1ab9d84b8cdc31f467fe57c9c792d74ac1816c634b5234f6b3285', '[\"*\"]', '2026-05-02 12:49:23', NULL, '2026-05-02 12:49:22', '2026-05-02 12:49:23'),
(73, 'App\\Models\\User', 11, 'auth_token', '8c23f6f8bb8393590845abec38775d989a6fef58f56869939fadc5e0b8d13517', '[\"*\"]', '2026-05-02 18:24:33', NULL, '2026-05-02 17:10:31', '2026-05-02 18:24:33'),
(74, 'App\\Models\\User', 1, 'auth_token', 'ba545b56aa5969dcc6be462d7d7c21de6fbfd7333dca505ae8c421cf532db2e1', '[\"*\"]', '2026-05-03 11:11:34', NULL, '2026-05-02 17:16:44', '2026-05-03 11:11:34'),
(77, 'App\\Models\\User', 9, 'auth_token', '42a60f83248f44b21eb325404d7ae903c76b7b0953b7ad61a65c37dce5742920', '[\"*\"]', '2026-05-03 15:56:57', NULL, '2026-05-03 11:41:15', '2026-05-03 15:56:57'),
(78, 'App\\Models\\User', 9, 'auth_token', '59ffe01937f5bf595d04f2bc974a2a6f5bc67e9a55da1a83499c4f1fee7b437e', '[\"*\"]', '2026-05-03 15:56:36', NULL, '2026-05-03 15:44:38', '2026-05-03 15:56:36'),
(82, 'App\\Models\\User', 10, 'auth_token', '5263aeec814b8193d96dca2ca1428dc2763b13e126a5e617f282dcd3bc7547f7', '[\"*\"]', '2026-05-04 16:04:21', NULL, '2026-05-04 14:51:28', '2026-05-04 16:04:21'),
(83, 'App\\Models\\User', 10, 'auth_token', '7006eeae448345f0b013b3d7f4feddeeb0ad72758b3ec01af8b09443f07854e1', '[\"*\"]', '2026-05-04 16:04:47', NULL, '2026-05-04 15:54:52', '2026-05-04 16:04:47'),
(85, 'App\\Models\\User', 10, 'auth_token', '797ae2f05f6362f7fb4779319c790ad17d76ccff422ff3891810363a49a29d81', '[\"*\"]', '2026-05-04 16:52:37', NULL, '2026-05-04 16:26:30', '2026-05-04 16:52:37'),
(86, 'App\\Models\\User', 11, 'auth_token', 'c5117b89d280f313810c1c285401d5cc865f73657722f222bdb8f0ceb1981a9e', '[\"*\"]', '2026-05-08 08:35:05', NULL, '2026-05-06 13:49:11', '2026-05-08 08:35:05'),
(87, 'App\\Models\\User', 13, 'auth_token', 'c1ae91a18550994f2ddd9bcb5b8b7f26bc7f0d0d4e0f9f634cb91bf80d09b2f2', '[\"*\"]', '2026-05-08 04:36:00', NULL, '2026-05-08 04:35:59', '2026-05-08 04:36:00'),
(88, 'App\\Models\\User', 13, 'auth_token', '62eceae3fa72bda50d6d2ea04584564c4049300d92c627408f5dc6339d2c4df1', '[\"*\"]', NULL, NULL, '2026-05-08 04:36:38', '2026-05-08 04:36:38');

-- --------------------------------------------------------

--
-- Table structure for table `plans`
--

CREATE TABLE `plans` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `name` varchar(255) NOT NULL,
  `price` decimal(10,2) NOT NULL DEFAULT 0.00,
  `duration_days` int(10) UNSIGNED NOT NULL DEFAULT 30,
  `features` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`features`)),
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `plans`
--

INSERT INTO `plans` (`id`, `name`, `price`, `duration_days`, `features`, `is_active`, `created_at`, `updated_at`) VALUES
(1, 'Trial Plan', 0.00, 10, '{\"analytics\":true,\"campaigns\":true,\"pos\":true,\"stories\":true,\"customers_export\":true,\"max_items\":30,\"max_categories\":5}', 1, '2026-04-23 03:59:28', '2026-04-23 03:59:28'),
(2, 'Plus', 10.00, 30, '{\"analytics\":true,\"campaigns\":true,\"pos\":false,\"stories\":true,\"customers_export\":false,\"max_items\":50,\"max_categories\":8}', 1, '2026-04-23 04:00:16', '2026-04-23 04:02:32'),
(3, 'Pro', 15.00, 30, '{\"analytics\":true,\"campaigns\":true,\"pos\":true,\"stories\":true,\"customers_export\":true,\"max_items\":80,\"max_categories\":15}', 1, '2026-04-23 04:01:13', '2026-04-23 04:01:13'),
(4, 'Starter', 0.00, 30, '{\"analytics\":false,\"pdf_export\":false,\"campaigns\":false,\"pos\":false,\"stories\":false,\"customers_export\":false,\"smart_ranking\":false,\"max_items\":20,\"max_categories\":5,\"max_marketplace_categories\":3,\"max_store_banners\":1,\"max_store_sections\":2,\"max_marketplace_promotions\":1}', 1, '2026-05-02 10:35:56', '2026-05-02 10:35:56'),
(5, 'Restaurant Pro', 49.00, 30, '{\"analytics\":true,\"pdf_export\":true,\"campaigns\":true,\"pos\":true,\"stories\":true,\"customers_export\":true,\"smart_ranking\":true,\"max_items\":0,\"max_categories\":0,\"max_marketplace_categories\":0,\"max_store_banners\":0,\"max_store_sections\":0,\"max_marketplace_promotions\":0}', 1, '2026-05-02 10:35:56', '2026-05-02 10:35:56'),
(6, 'Marketplace Pro', 79.00, 30, '{\"analytics\":true,\"pdf_export\":true,\"campaigns\":true,\"pos\":true,\"stories\":true,\"customers_export\":true,\"smart_ranking\":true,\"max_items\":0,\"max_categories\":0,\"max_marketplace_categories\":0,\"max_store_banners\":0,\"max_store_sections\":0,\"max_marketplace_promotions\":0}', 1, '2026-05-02 10:35:56', '2026-05-02 10:35:56');

-- --------------------------------------------------------

--
-- Table structure for table `platform_settings`
--

CREATE TABLE `platform_settings` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `platform_name` varchar(255) NOT NULL DEFAULT 'Osdoo',
  `platform_logo` varchar(255) DEFAULT NULL,
  `platform_favicon` varchar(255) DEFAULT NULL,
  `brand_display_mode` varchar(32) NOT NULL DEFAULT 'logo_and_text',
  `header_logo_position` varchar(32) NOT NULL DEFAULT 'left',
  `footer_logo_position` varchar(32) NOT NULL DEFAULT 'left',
  `support_email` varchar(255) DEFAULT NULL,
  `support_phone` varchar(255) DEFAULT NULL,
  `facebook_url` varchar(255) DEFAULT NULL,
  `instagram_url` varchar(255) DEFAULT NULL,
  `whatsapp_url` varchar(255) DEFAULT NULL,
  `x_url` varchar(255) DEFAULT NULL,
  `linkedin_url` varchar(255) DEFAULT NULL,
  `tiktok_url` varchar(2048) DEFAULT NULL,
  `website_url` varchar(2048) DEFAULT NULL,
  `homepage_variant` varchar(1) NOT NULL DEFAULT 'A',
  `hero_title` varchar(255) DEFAULT NULL,
  `hero_subtitle` text DEFAULT NULL,
  `hero_cta_text` varchar(255) DEFAULT NULL,
  `hero_cta_secondary` varchar(255) DEFAULT NULL,
  `show_features_section` tinyint(1) NOT NULL DEFAULT 1,
  `show_restaurants_section` tinyint(1) NOT NULL DEFAULT 1,
  `show_pricing_section` tinyint(1) NOT NULL DEFAULT 1,
  `primary_color` varchar(20) NOT NULL DEFAULT '#14B8A6',
  `secondary_color` varchar(20) NOT NULL DEFAULT '#0F172A',
  `show_social_links` tinyint(1) NOT NULL DEFAULT 1,
  `footer_text` varchar(255) DEFAULT NULL,
  `show_footer` tinyint(1) NOT NULL DEFAULT 1,
  `show_footer_links` tinyint(1) NOT NULL DEFAULT 1,
  `homepage_sections` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`homepage_sections`)),
  `pages_config` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`pages_config`)),
  `show_admin_restaurants_total` tinyint(1) NOT NULL DEFAULT 1,
  `show_admin_restaurants_active` tinyint(1) NOT NULL DEFAULT 1,
  `show_admin_restaurants_disabled` tinyint(1) NOT NULL DEFAULT 1,
  `show_admin_restaurants_verified` tinyint(1) NOT NULL DEFAULT 1,
  `show_public_restaurants_stats` tinyint(1) NOT NULL DEFAULT 1,
  `stripe_publishable_key` varchar(255) DEFAULT NULL,
  `stripe_secret_key` text DEFAULT NULL,
  `stripe_webhook_secret` text DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `public_marketplace_enabled` tinyint(1) NOT NULL DEFAULT 1,
  `public_marketplace_heading` varchar(255) DEFAULT NULL,
  `public_marketplace_subheading` varchar(500) DEFAULT NULL,
  `public_marketplace_search_placeholder` varchar(255) DEFAULT NULL,
  `public_marketplace_show_location_label` tinyint(1) NOT NULL DEFAULT 1,
  `public_marketplace_show_categories` tinyint(1) NOT NULL DEFAULT 1,
  `public_marketplace_category_order` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`public_marketplace_category_order`)),
  `public_marketplace_show_hero_promo` tinyint(1) NOT NULL DEFAULT 1,
  `public_marketplace_hero_promo_label` varchar(120) DEFAULT NULL,
  `public_marketplace_hero_promo_title` varchar(255) DEFAULT NULL,
  `public_marketplace_hero_promo_subtitle` varchar(500) DEFAULT NULL,
  `public_marketplace_hero_promo_cta_text` varchar(120) DEFAULT NULL,
  `public_marketplace_hero_promo_cta_target` varchar(255) DEFAULT NULL,
  `public_marketplace_hero_promo_image` varchar(2048) DEFAULT NULL,
  `public_marketplace_promo_banners` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`public_marketplace_promo_banners`)),
  `discover_categories` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`discover_categories`)),
  `discover_sections` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`discover_sections`)),
  `public_marketplace_show_deals_carousel` tinyint(1) NOT NULL DEFAULT 1,
  `public_marketplace_deals_title` varchar(255) DEFAULT NULL,
  `public_marketplace_deals_subtitle` varchar(500) DEFAULT NULL,
  `public_marketplace_deals_limit` tinyint(3) UNSIGNED NOT NULL DEFAULT 6,
  `public_marketplace_show_featured_section` tinyint(1) NOT NULL DEFAULT 1,
  `public_marketplace_show_sponsored_section` tinyint(1) NOT NULL DEFAULT 1,
  `public_marketplace_show_rating` tinyint(1) NOT NULL DEFAULT 1,
  `public_marketplace_show_review_count` tinyint(1) NOT NULL DEFAULT 1,
  `public_marketplace_show_delivery_time` tinyint(1) NOT NULL DEFAULT 1,
  `public_marketplace_show_price_level` tinyint(1) NOT NULL DEFAULT 1,
  `public_marketplace_show_tags` tinyint(1) NOT NULL DEFAULT 1,
  `platform_delivery_pricing_mode` varchar(32) NOT NULL DEFAULT 'both',
  `platform_delivery_price_per_km` decimal(10,4) DEFAULT NULL,
  `platform_minimum_delivery_fee` decimal(10,2) DEFAULT NULL,
  `platform_max_delivery_distance_km` decimal(10,2) DEFAULT NULL,
  `platform_flat_delivery_fee` decimal(10,2) DEFAULT NULL,
  `enable_map_picker` tinyint(1) NOT NULL DEFAULT 0,
  `google_maps_api_key` varchar(2048) DEFAULT NULL,
  `maintenance_enabled` tinyint(1) NOT NULL DEFAULT 0,
  `maintenance_title` varchar(255) DEFAULT NULL,
  `maintenance_message` text DEFAULT NULL,
  `maintenance_support_text` varchar(500) DEFAULT NULL,
  `maintenance_allow_admin_access` tinyint(1) NOT NULL DEFAULT 1,
  `maintenance_allow_owner_access` tinyint(1) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `platform_settings`
--

INSERT INTO `platform_settings` (`id`, `platform_name`, `platform_logo`, `platform_favicon`, `brand_display_mode`, `header_logo_position`, `footer_logo_position`, `support_email`, `support_phone`, `facebook_url`, `instagram_url`, `whatsapp_url`, `x_url`, `linkedin_url`, `tiktok_url`, `website_url`, `homepage_variant`, `hero_title`, `hero_subtitle`, `hero_cta_text`, `hero_cta_secondary`, `show_features_section`, `show_restaurants_section`, `show_pricing_section`, `primary_color`, `secondary_color`, `show_social_links`, `footer_text`, `show_footer`, `show_footer_links`, `homepage_sections`, `pages_config`, `show_admin_restaurants_total`, `show_admin_restaurants_active`, `show_admin_restaurants_disabled`, `show_admin_restaurants_verified`, `show_public_restaurants_stats`, `stripe_publishable_key`, `stripe_secret_key`, `stripe_webhook_secret`, `created_at`, `updated_at`, `public_marketplace_enabled`, `public_marketplace_heading`, `public_marketplace_subheading`, `public_marketplace_search_placeholder`, `public_marketplace_show_location_label`, `public_marketplace_show_categories`, `public_marketplace_category_order`, `public_marketplace_show_hero_promo`, `public_marketplace_hero_promo_label`, `public_marketplace_hero_promo_title`, `public_marketplace_hero_promo_subtitle`, `public_marketplace_hero_promo_cta_text`, `public_marketplace_hero_promo_cta_target`, `public_marketplace_hero_promo_image`, `public_marketplace_promo_banners`, `discover_categories`, `discover_sections`, `public_marketplace_show_deals_carousel`, `public_marketplace_deals_title`, `public_marketplace_deals_subtitle`, `public_marketplace_deals_limit`, `public_marketplace_show_featured_section`, `public_marketplace_show_sponsored_section`, `public_marketplace_show_rating`, `public_marketplace_show_review_count`, `public_marketplace_show_delivery_time`, `public_marketplace_show_price_level`, `public_marketplace_show_tags`, `platform_delivery_pricing_mode`, `platform_delivery_price_per_km`, `platform_minimum_delivery_fee`, `platform_max_delivery_distance_km`, `platform_flat_delivery_fee`, `enable_map_picker`, `google_maps_api_key`, `maintenance_enabled`, `maintenance_title`, `maintenance_message`, `maintenance_support_text`, `maintenance_allow_admin_access`, `maintenance_allow_owner_access`) VALUES
(1, 'OSDOO Demo', '/storage/platform/eCLTSk3T2HzHv6JNaoOkbeRN2C4FHBgCkEfiqyz5.png', '/storage/platform/jfxlTPkglr6Jm3NwtoOkxzZfypSMfSSQyl8Zv0S8.png', 'logo_and_text', 'left', 'left', 'hello@osdoo.demo', '+961 76601523', NULL, NULL, NULL, NULL, NULL, NULL, 'https://demo.osdoo.com', 'A', 'OSDOO commerce, live in one polished demo', 'Explore restaurant ordering, grocery storefronts, hybrid commerce, POS, drivers, admin controls, and real-time order tracking in a safe public demo.', 'Explore the marketplace', 'Open demo dashboard', 1, 1, 1, '#0f766e', '#111827', 1, 'OSDOO public demo - all payments and data are demo-safe.', 1, 1, '[{\"key\":\"hero\",\"enabled\":true},{\"key\":\"features\",\"enabled\":true},{\"key\":\"restaurants\",\"enabled\":true},{\"key\":\"pricing\",\"enabled\":true},{\"key\":\"cta\",\"enabled\":true},{\"key\":\"footer\",\"enabled\":true}]', '[{\"slug\":\"about\",\"title\":\"About Us\",\"subtitle\":\"Learn more about our restaurant ordering platform.\",\"content\":\"We help restaurants publish branded menus, receive orders, and manage customer experiences from one connected platform.\",\"published\":true,\"seo_title\":\"About Us\",\"seo_description\":\"Learn more about the platform.\"},{\"slug\":\"contact\",\"title\":\"Contact\",\"subtitle\":\"Reach the platform support team.\",\"content\":\"Use the support details configured by the platform owner to contact the team.\",\"published\":true,\"seo_title\":\"Contact\",\"seo_description\":\"Contact platform support.\"},{\"slug\":\"privacy\",\"title\":\"Privacy Policy\",\"subtitle\":\"How information is handled across the platform.\",\"content\":\"This page can be edited from the platform settings area. Add your privacy policy before launch.\",\"published\":true,\"seo_title\":\"Privacy Policy\",\"seo_description\":\"Read the platform privacy policy.\"},{\"slug\":\"terms\",\"title\":\"Terms of Use\",\"subtitle\":\"Usage terms for restaurants and customers.\",\"content\":\"This page can be edited from the platform settings area. Add your terms of use before launch.\",\"published\":true,\"seo_title\":\"Terms of Use\",\"seo_description\":\"Read the platform terms of use.\"}]', 1, 1, 0, 1, 0, NULL, 'eyJpdiI6Ik9SSkxsZjcrTVZISkpCV0EzRTd1V0E9PSIsInZhbHVlIjoid1hPZW5nVUl4bkJNa1RwOER3T0tlZz09IiwibWFjIjoiYmYyMGJjZmYwYTMwMTIxYWM0ODYwZTFmMDQwZTlmNDYxYTRmZjA0Njg4YzNjY2UyODNjMDc2MTJlNDM0NjY1ZSIsInRhZyI6IiJ9', NULL, '2026-04-22 13:53:33', '2026-05-08 08:24:41', 1, 'Discover live demo businesses', 'Restaurant, grocery, and hybrid storefronts seeded with realistic products, stories, banners, orders, drivers, and payment flows.', 'Search meals, groceries, stores, and demo products', 1, 1, '[\"all\",\"burger\",\"pizza\",\"chicken\",\"grocery\",\"shops\"]', 1, 'Public demo', 'Checkout, track, and manage orders without real payments', 'Use cash or demo proof upload. No live card processor or real money is required.', 'Start exploring', '/discover', '/storage/demo/banners/discover-hero.svg', '[{\"id\":\"banner-1\",\"image\":\"\\/storage\\/platform\\/marketplace\\/FfMih5IAZWmb7SbiTHrRGFV40z4s5OkAyhlz4o4O.jpg\",\"title\":\"Demo checkout is safe\",\"subtitle\":\"Place orders without charging a real card.\",\"cta_text\":\"Try checkout\",\"cta_link\":\"\\/discover\",\"active\":true,\"order\":1},{\"id\":\"banner-2\",\"image\":\"\\/storage\\/platform\\/marketplace\\/i4fN3e3g9EVA1fyWPZop57LG6mDRLzSQGa6S9sW3.png\",\"title\":\"Dashboards are ready\",\"subtitle\":\"Admin, owner, driver, and POS data are preloaded.\",\"cta_text\":\"Sign in\",\"cta_link\":\"\\/login\",\"active\":true,\"order\":2},{\"id\":\"banner-3\",\"image\":\"\\/storage\\/platform\\/marketplace\\/IONV9xufsIjfVf9wKiL1ekOkofjtujky092nAbhS.png\",\"title\":\"\",\"subtitle\":\"\",\"cta_text\":\"\",\"cta_link\":\"\",\"active\":true,\"order\":3},{\"id\":\"banner-4\",\"image\":\"\",\"title\":\"\",\"subtitle\":\"\",\"cta_text\":\"\",\"cta_link\":\"\",\"active\":true,\"order\":4}]', '[{\"id\":\"restaurants\",\"name\":\"Restaurants\",\"key\":\"restaurants\",\"image\":\"\\/storage\\/platform\\/marketplace\\/categories\\/7rws4UYc7CxZWZDwdk7ZtXM2dehgnJqFaMB2xbBz.png\",\"active\":true,\"order\":1},{\"id\":\"grocery\",\"name\":\"Grocery\",\"key\":\"grocery\",\"image\":\"\\/storage\\/platform\\/marketplace\\/categories\\/NWQPNhuVXcK4LftRphUQsSxs2HMDlMjL58YvmNHO.webp\",\"active\":true,\"order\":2},{\"id\":\"hybrid\",\"name\":\"Hybrid\",\"key\":\"hybrid\",\"image\":\"\\/storage\\/platform\\/marketplace\\/categories\\/ir7Xw4WMREJulFq3GSyhOGjOKFWBPIyQY1FdOg83.webp\",\"active\":true,\"order\":3}]', '[{\"id\":\"featured-demo\",\"title\":\"Featured demo storefronts\",\"subtitle\":\"The core buyer journey across food, grocery, and hybrid commerce.\",\"type\":\"featured\",\"style\":\"carousel\",\"business_ids\":[6,7,9],\"active\":true,\"order\":1},{\"id\":\"grocery-demo\",\"title\":\"Grocery and retail mode\",\"subtitle\":\"Sections, banners, promotions, and product discovery for store operators.\",\"type\":\"grocery\",\"style\":\"grid\",\"business_ids\":[6,7,9],\"active\":true,\"order\":2},{\"id\":\"restaurant-demo\",\"title\":\"Restaurant and POS mode\",\"subtitle\":\"Menu ordering, table flow, driver workflow, and dashboard operations.\",\"type\":\"restaurants\",\"style\":\"carousel\",\"business_ids\":[6,7,9],\"active\":true,\"order\":3}]', 1, 'Demo deals buyers can inspect', 'Promotions, smart ranking, and storefront merchandising are all populated.', 12, 1, 1, 1, 1, 1, 1, 1, 'both', 0.0000, 0.00, NULL, 0.00, 0, NULL, 0, 'We Will Back Soon', NULL, NULL, 1, 1);

-- --------------------------------------------------------

--
-- Table structure for table `promo_codes`
--

CREATE TABLE `promo_codes` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `restaurant_id` bigint(20) UNSIGNED NOT NULL,
  `code` varchar(64) NOT NULL,
  `type` varchar(16) NOT NULL DEFAULT 'percent',
  `value` decimal(18,2) NOT NULL DEFAULT 0.00,
  `min_order` decimal(18,2) DEFAULT NULL,
  `max_discount` decimal(18,2) DEFAULT NULL,
  `expires_at` timestamp NULL DEFAULT NULL,
  `usage_limit` int(10) UNSIGNED DEFAULT NULL,
  `used_count` int(10) UNSIGNED NOT NULL DEFAULT 0,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `restaurants`
--

CREATE TABLE `restaurants` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `name` varchar(255) NOT NULL,
  `slug` varchar(255) NOT NULL,
  `email` varchar(255) DEFAULT NULL,
  `phone` varchar(255) DEFAULT NULL,
  `cover_image` varchar(255) DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `is_verified` tinyint(1) NOT NULL DEFAULT 0,
  `plan` varchar(255) NOT NULL DEFAULT 'free',
  `stripe_account_id` varchar(255) DEFAULT NULL,
  `stripe_charges_enabled` tinyint(1) NOT NULL DEFAULT 0,
  `stripe_details_submitted` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `menu_template` varchar(255) NOT NULL DEFAULT 'modern',
  `menu_primary_color` varchar(20) NOT NULL DEFAULT '#14B8A6',
  `menu_accent_color` varchar(20) NOT NULL DEFAULT '#F97316',
  `menu_style` varchar(20) NOT NULL DEFAULT 'light',
  `instagram` varchar(255) DEFAULT NULL,
  `facebook` varchar(255) DEFAULT NULL,
  `tiktok` varchar(255) DEFAULT NULL,
  `website` varchar(255) DEFAULT NULL,
  `google_maps_link` varchar(2048) DEFAULT NULL,
  `business_mode` varchar(20) NOT NULL DEFAULT 'food',
  `store_type` varchar(64) DEFAULT NULL,
  `store_type_custom` varchar(200) DEFAULT NULL,
  `is_featured` tinyint(1) NOT NULL DEFAULT 0,
  `is_sponsored` tinyint(1) NOT NULL DEFAULT 0,
  `listing_priority` int(11) NOT NULL DEFAULT 0,
  `price_level` tinyint(3) UNSIGNED DEFAULT NULL,
  `marketplace_tags` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`marketplace_tags`)),
  `discount_percent` tinyint(3) UNSIGNED DEFAULT NULL,
  `promo_label` varchar(120) DEFAULT NULL,
  `has_free_delivery` tinyint(1) NOT NULL DEFAULT 0,
  `rating` decimal(3,2) DEFAULT NULL,
  `reviews_count` int(10) UNSIGNED NOT NULL DEFAULT 0,
  `featured_until` timestamp NULL DEFAULT NULL,
  `sponsored_until` timestamp NULL DEFAULT NULL,
  `store_lat` decimal(10,7) DEFAULT NULL,
  `store_lng` decimal(10,7) DEFAULT NULL,
  `approval_status` varchar(32) NOT NULL DEFAULT 'pending',
  `feature_overrides` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`feature_overrides`)),
  `commission_percentage` decimal(5,2) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `restaurants`
--

INSERT INTO `restaurants` (`id`, `name`, `slug`, `email`, `phone`, `cover_image`, `is_active`, `is_verified`, `plan`, `stripe_account_id`, `stripe_charges_enabled`, `stripe_details_submitted`, `created_at`, `updated_at`, `menu_template`, `menu_primary_color`, `menu_accent_color`, `menu_style`, `instagram`, `facebook`, `tiktok`, `website`, `google_maps_link`, `business_mode`, `store_type`, `store_type_custom`, `is_featured`, `is_sponsored`, `listing_priority`, `price_level`, `marketplace_tags`, `discount_percent`, `promo_label`, `has_free_delivery`, `rating`, `reviews_count`, `featured_until`, `sponsored_until`, `store_lat`, `store_lng`, `approval_status`, `feature_overrides`, `commission_percentage`) VALUES
(1, 'Beirut Bites', 'beirut-bites', 'beirutbites@osdoo.com', '76601523', '/storage/restaurants/covers/5y3s7zj97oNMbNApRYplLUmLZETdjBnpyPOo6Qlq.jpg', 0, 1, 'free', NULL, 0, 0, '2026-04-22 14:12:45', '2026-05-03 11:24:50', 'cards', '#14B8A6', '#2e74ff', 'light', 'https://www.instagram.com/', 'https://www.facebook.com/', 'https://www.tiktok.com/', 'https://www.instagram.com/', NULL, 'restaurant', NULL, NULL, 0, 0, 0, 2, '[\"Snaks\"]', NULL, NULL, 0, 4.67, 3, NULL, NULL, 33.8999008, 35.4803153, 'approved', NULL, NULL),
(6, 'Cedar Table', 'osdoo-demo', 'owner@osdoo.demo', '03123456', '/storage/restaurants/covers/lTeu75z7rw1B117Mrl5lpbCGRsZc802TCqQda6RG.jpg', 1, 1, 'free', NULL, 0, 0, '2026-05-02 10:35:56', '2026-05-08 07:34:08', 'modern', '#14B8A6', '#F97316', 'light', NULL, NULL, NULL, NULL, NULL, 'restaurant', NULL, NULL, 1, 0, 20, 2, NULL, NULL, NULL, 0, 5.00, 1, NULL, NULL, NULL, NULL, 'approved', NULL, NULL),
(7, 'Urban Basket', 'freshmart-demo', 'grocery@osdoo.demo', '03999000', '/storage/restaurants/covers/znrQx5hKG6IY6CFgc9924NhBoRNpJcOW48iqCpom.jpg', 1, 1, 'free', NULL, 0, 0, '2026-05-02 10:35:57', '2026-05-08 07:45:29', 'modern', '#0ea5e9', '#F97316', 'light', NULL, NULL, NULL, NULL, NULL, 'grocery', NULL, NULL, 1, 1, 80, 2, '[\"grocery\",\"beauty\",\"electronics\",\"fast delivery\"]', 20, 'Fresh deals every day', 1, 5.00, 1, '2026-08-08 04:31:59', '2026-07-08 04:31:59', NULL, NULL, 'approved', NULL, 12.50),
(8, 'Hybird Demo', 'hybird-demo', 'hybird@osdoo.test', '01123456', '/storage/restaurants/covers/eVG3TAElZ3EzxMk2tumUtEcFEfKp75oRsjVRfMIo.jpg', 1, 1, 'free', NULL, 0, 0, '2026-05-02 12:49:21', '2026-05-03 18:10:16', 'minimal', '#14B8A6', '#F97316', 'light', NULL, NULL, NULL, NULL, NULL, 'hybrid', NULL, NULL, 0, 0, 0, NULL, NULL, NULL, NULL, 0, NULL, 0, NULL, NULL, NULL, NULL, 'approved', NULL, NULL),
(9, 'Market Kitchen', 'market-kitchen-demo', 'kitchen@osdoo.demo', '03444555', '/storage/demo/stores/market-kitchen-cover.svg', 0, 1, 'free', NULL, 0, 0, '2026-05-08 04:30:47', '2026-05-08 08:04:56', 'modern', '#14B8A6', '#F97316', 'light', NULL, NULL, NULL, NULL, NULL, 'hybrid', 'specialty_store', NULL, 1, 0, 60, 3, '[\"hybrid\",\"prepared food\",\"pantry\",\"meal kits\"]', 15, 'Lunch kits and pantry bundles', 0, 5.00, 1, NULL, NULL, NULL, NULL, 'approved', NULL, 10.00);

-- --------------------------------------------------------

--
-- Table structure for table `restaurant_tables`
--

CREATE TABLE `restaurant_tables` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `restaurant_id` bigint(20) UNSIGNED NOT NULL,
  `label` varchar(255) NOT NULL,
  `status` enum('available','occupied') NOT NULL DEFAULT 'available',
  `sort_order` int(11) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `restaurant_tables`
--

INSERT INTO `restaurant_tables` (`id`, `restaurant_id`, `label`, `status`, `sort_order`, `created_at`, `updated_at`) VALUES
(1, 1, 'T1', 'available', NULL, '2026-04-28 14:53:11', '2026-04-28 14:53:11'),
(9, 1, 'T2', 'available', NULL, '2026-04-28 14:54:32', '2026-04-28 14:55:01'),
(10, 1, 'T3', 'available', NULL, '2026-04-28 14:54:40', '2026-04-28 14:54:40'),
(11, 6, 'T1 Window', 'available', 10, '2026-05-08 04:30:43', '2026-05-08 04:30:43'),
(12, 6, 'T2 Patio', 'occupied', 20, '2026-05-08 04:30:43', '2026-05-08 04:30:43'),
(13, 6, 'T3 Family', 'available', 30, '2026-05-08 04:30:43', '2026-05-08 04:30:43'),
(14, 6, 'T4 Bar', 'available', 40, '2026-05-08 04:30:43', '2026-05-08 04:30:43');

-- --------------------------------------------------------

--
-- Table structure for table `reviews`
--

CREATE TABLE `reviews` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `restaurant_id` bigint(20) UNSIGNED NOT NULL,
  `order_id` bigint(20) UNSIGNED NOT NULL,
  `customer_id` bigint(20) UNSIGNED DEFAULT NULL,
  `customer_name` varchar(255) DEFAULT NULL,
  `rating` tinyint(3) UNSIGNED NOT NULL,
  `comment` text DEFAULT NULL,
  `is_approved` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `reviews`
--

INSERT INTO `reviews` (`id`, `restaurant_id`, `order_id`, `customer_id`, `customer_name`, `rating`, `comment`, `is_approved`, `created_at`, `updated_at`) VALUES
(1, 1, 49, 2, 'imad S.', 5, NULL, 1, '2026-04-30 11:19:33', '2026-04-30 11:19:33'),
(2, 1, 50, 2, 'imadoo', 4, NULL, 1, '2026-04-30 11:34:54', '2026-04-30 11:34:54'),
(3, 1, 88, 2, 'imad S.', 5, 'nice', 1, '2026-05-01 08:07:14', '2026-05-01 08:07:14'),
(4, 6, 98, 8, 'Maya Haddad', 5, 'Smooth ordering, clear tracking, and the storefront felt premium.', 1, '2026-05-08 04:32:01', '2026-05-08 04:32:01'),
(5, 7, 97, 11, 'Maya Haddad', 5, 'Smooth ordering, clear tracking, and the storefront felt premium.', 1, '2026-05-08 04:32:02', '2026-05-08 04:32:02'),
(6, 9, 113, 14, 'Maya Haddad', 5, 'Smooth ordering, clear tracking, and the storefront felt premium.', 1, '2026-05-08 04:32:02', '2026-05-08 04:32:02');

-- --------------------------------------------------------

--
-- Table structure for table `sessions`
--

CREATE TABLE `sessions` (
  `id` varchar(255) NOT NULL,
  `user_id` bigint(20) UNSIGNED DEFAULT NULL,
  `ip_address` varchar(45) DEFAULT NULL,
  `user_agent` text DEFAULT NULL,
  `payload` longtext NOT NULL,
  `last_activity` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `sessions`
--

INSERT INTO `sessions` (`id`, `user_id`, `ip_address`, `user_agent`, `payload`, `last_activity`) VALUES
('2XBGXPRudHzOzJrxyDZzmzqpNYeFXq6eONWuD0Rr', NULL, '127.0.0.1', 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Mobile Safari/537.36', 'YTozOntzOjY6Il90b2tlbiI7czo0MDoibmhFMTZHbTBQclNHM1lPUEJVVXF5bFRXaXdNcUVDVnk1aUNhdlZBUSI7czo5OiJfcHJldmlvdXMiO2E6Mjp7czozOiJ1cmwiO3M6NDM6Imh0dHA6Ly9yZWpvaWNlLWdydWItaGVzaXRhdGUubmdyb2stZnJlZS5kZXYiO3M6NToicm91dGUiO047fXM6NjoiX2ZsYXNoIjthOjI6e3M6Mzoib2xkIjthOjA6e31zOjM6Im5ldyI7YTowOnt9fX0=', 1777112519),
('3ky80lsCJV2b6TDKs1T14LFYehIMy7YcivjI9Zkq', NULL, '127.0.0.1', 'WhatsApp/2.2613.101 W', 'YTozOntzOjY6Il90b2tlbiI7czo0MDoieXA3YTZjaElZeUhoOW9jZ0VCNFlHaFhxMUdmZGpsNEQ4TDdOc09lTyI7czo5OiJfcHJldmlvdXMiO2E6Mjp7czozOiJ1cmwiO3M6NDM6Imh0dHA6Ly9yZWpvaWNlLWdydWItaGVzaXRhdGUubmdyb2stZnJlZS5kZXYiO3M6NToicm91dGUiO047fXM6NjoiX2ZsYXNoIjthOjI6e3M6Mzoib2xkIjthOjA6e31zOjM6Im5ldyI7YTowOnt9fX0=', 1777112149),
('aoKpJ1a1YlY6q6FgXqKXFskZGWGL4lCGVF0JdmR7', NULL, '127.0.0.1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36 Edg/147.0.0.0', 'YTozOntzOjY6Il90b2tlbiI7czo0MDoiSjdJUGJMajliRUxrYmpVOHBaaktMREpLaGVDNjVvQUt2cUFJbWV4VSI7czo5OiJfcHJldmlvdXMiO2E6Mjp7czozOiJ1cmwiO3M6NDM6Imh0dHA6Ly9yZWpvaWNlLWdydWItaGVzaXRhdGUubmdyb2stZnJlZS5kZXYiO3M6NToicm91dGUiO047fXM6NjoiX2ZsYXNoIjthOjI6e3M6Mzoib2xkIjthOjA6e31zOjM6Im5ldyI7YTowOnt9fX0=', 1777124740),
('BBEAAsOz9FgIZDOAFc2QfE3St0ADd1uBLPVt8saO', NULL, '127.0.0.1', 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Mobile Safari/537.36', 'YTozOntzOjY6Il90b2tlbiI7czo0MDoiRkNGeGU0OVFmZkozOHVLMjg2Vk5RT3ZiS21hNjIzUlMwdFNiUzJHcSI7czo5OiJfcHJldmlvdXMiO2E6Mjp7czozOiJ1cmwiO3M6NDM6Imh0dHA6Ly9yZWpvaWNlLWdydWItaGVzaXRhdGUubmdyb2stZnJlZS5kZXYiO3M6NToicm91dGUiO047fXM6NjoiX2ZsYXNoIjthOjI6e3M6Mzoib2xkIjthOjA6e31zOjM6Im5ldyI7YTowOnt9fX0=', 1777123093),
('CBjNKevmfiVDzbFzYkUkw2JiIc45FIyjdcKRCz9z', NULL, '127.0.0.1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36 Edg/147.0.0.0', 'YTozOntzOjY6Il90b2tlbiI7czo0MDoidjVJSnZiY0J2ZWdnQVJCNmlsNjVheDNYSmpMa1RGTFQwUEREYmo3NyI7czo5OiJfcHJldmlvdXMiO2E6Mjp7czozOiJ1cmwiO3M6NDM6Imh0dHA6Ly9yZWpvaWNlLWdydWItaGVzaXRhdGUubmdyb2stZnJlZS5kZXYiO3M6NToicm91dGUiO047fXM6NjoiX2ZsYXNoIjthOjI6e3M6Mzoib2xkIjthOjA6e31zOjM6Im5ldyI7YTowOnt9fX0=', 1777124766),
('cfTw6YeHncFioAFW31t041wtpsoQ61v0Tl4tP7np', NULL, '127.0.0.1', 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Mobile Safari/537.36', 'YTozOntzOjY6Il90b2tlbiI7czo0MDoiVXlET2lLaEgyYnRxc1ZOb2p5OUtob1Y5MU9ZOGRNRVN0V2EwT0VEYiI7czo5OiJfcHJldmlvdXMiO2E6Mjp7czozOiJ1cmwiO3M6NjM6Imh0dHA6Ly9yZWpvaWNlLWdydWItaGVzaXRhdGUubmdyb2stZnJlZS5kZXYvP3Rva2VuPWdKaFFkZUR3OENYQSI7czo1OiJyb3V0ZSI7Tjt9czo2OiJfZmxhc2giO2E6Mjp7czozOiJvbGQiO2E6MDp7fXM6MzoibmV3IjthOjA6e319fQ==', 1777126606),
('EBU8tjF8ZSf8QLmzHUNxwncKDwkWX3it1GbaJgtN', NULL, '127.0.0.1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36 Edg/147.0.0.0', 'YTozOntzOjY6Il90b2tlbiI7czo0MDoibGJqR1F4UmhOZGhhWlVuaExZQTdBMUszRkxMV1VDdWZkamRMNVU0aCI7czo5OiJfcHJldmlvdXMiO2E6Mjp7czozOiJ1cmwiO3M6MjE6Imh0dHA6Ly8xMjcuMC4wLjE6ODAwMCI7czo1OiJyb3V0ZSI7Tjt9czo2OiJfZmxhc2giO2E6Mjp7czozOiJvbGQiO2E6MDp7fXM6MzoibmV3IjthOjA6e319fQ==', 1777491761),
('g2IZ94XYjoA6IpCSsf0HU0xVXuuYCZOofHt70pOl', NULL, '127.0.0.1', 'Mozilla/5.0 (Windows NT 10.0; Microsoft Windows 10.0.22000; en-US) PowerShell/7.5.5', 'YTozOntzOjY6Il90b2tlbiI7czo0MDoiRUNYREFRZXR0Nm12RkVaZm5UUVJSYUVITjJTZ0dLemtKTlpuck5NMCI7czo5OiJfcHJldmlvdXMiO2E6Mjp7czozOiJ1cmwiO3M6MjE6Imh0dHA6Ly8xMjcuMC4wLjE6ODAyNiI7czo1OiJyb3V0ZSI7Tjt9czo2OiJfZmxhc2giO2E6Mjp7czozOiJvbGQiO2E6MDp7fXM6MzoibmV3IjthOjA6e319fQ==', 1778225761),
('gibhv7110ICIzSwV84LkkTzWLZfgzp0Lme3hG8lO', NULL, '127.0.0.1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:150.0) Gecko/20100101 Firefox/150.0', 'YTo0OntzOjY6Il90b2tlbiI7czo0MDoiMGlnZTRzcXMxTk1tbU9HOFN0Y0w4ZWJRQ3M4a1RBWWJkNlpqbW9GNCI7czo5OiJfcHJldmlvdXMiO2E6Mjp7czozOiJ1cmwiO3M6NDE6Imh0dHA6Ly8xMjcuMC4wLjE6ODAwMC9pbnN0YWxsL2Vudmlyb25tZW50IjtzOjU6InJvdXRlIjtzOjE5OiJpbnN0YWxsLmVudmlyb25tZW50Ijt9czo2OiJfZmxhc2giO2E6Mjp7czozOiJvbGQiO2E6MDp7fXM6MzoibmV3IjthOjA6e319czo5OiJpbnN0YWxsZXIiO2E6MTp7czoxOToicmVxdWlyZW1lbnRzX3Bhc3NlZCI7YjoxO319', 1778089079),
('JqW4ogKTyiVgfj2l2ZzBmGynjifGJM7WH84zxIBs', NULL, '127.0.0.1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36 Edg/147.0.0.0', 'YTozOntzOjY6Il90b2tlbiI7czo0MDoiNDBOcGVmZW1nMVlzSVBzRkpYd1RYdW9pb2lCSWZZZmlGcThzaHN2ZiI7czo5OiJfcHJldmlvdXMiO2E6Mjp7czozOiJ1cmwiO3M6NDM6Imh0dHA6Ly9yZWpvaWNlLWdydWItaGVzaXRhdGUubmdyb2stZnJlZS5kZXYiO3M6NToicm91dGUiO047fXM6NjoiX2ZsYXNoIjthOjI6e3M6Mzoib2xkIjthOjA6e31zOjM6Im5ldyI7YTowOnt9fX0=', 1777124783),
('JXHV7pMPkVI7idGlwiS93vlUpYdUmplYHZnF5K2B', NULL, '127.0.0.1', 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Mobile Safari/537.36', 'YTozOntzOjY6Il90b2tlbiI7czo0MDoiVmZVOXVwU29qdGh5aGZDRHdtYkdTQm1tREd1NTR4cFJ0bmRTMDZHRCI7czo5OiJfcHJldmlvdXMiO2E6Mjp7czozOiJ1cmwiO3M6NDM6Imh0dHA6Ly9yZWpvaWNlLWdydWItaGVzaXRhdGUubmdyb2stZnJlZS5kZXYiO3M6NToicm91dGUiO047fXM6NjoiX2ZsYXNoIjthOjI6e3M6Mzoib2xkIjthOjA6e31zOjM6Im5ldyI7YTowOnt9fX0=', 1777123098),
('mBrz7LIYGC9jh4Hxg62lvuJj3RjkJCMEwKKqoOs8', NULL, '127.0.0.1', 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Mobile Safari/537.36', 'YTozOntzOjY6Il90b2tlbiI7czo0MDoiazdVSHNKdnVoaTMzYTlxR25ub1Vsc0k1RVkwM3FESUNYQmlVT01qZyI7czo5OiJfcHJldmlvdXMiO2E6Mjp7czozOiJ1cmwiO3M6NDM6Imh0dHA6Ly9yZWpvaWNlLWdydWItaGVzaXRhdGUubmdyb2stZnJlZS5kZXYiO3M6NToicm91dGUiO047fXM6NjoiX2ZsYXNoIjthOjI6e3M6Mzoib2xkIjthOjA6e31zOjM6Im5ldyI7YTowOnt9fX0=', 1777123095),
('U1yYDgpKSJBbLIWIvY97MPYJ8ndOyO2J2CIN7SsH', NULL, '127.0.0.1', 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Mobile Safari/537.36', 'YTozOntzOjY6Il90b2tlbiI7czo0MDoiOHBobEN2RFVJRGtJaUs0V2dva2ljYWlxMjBpQk9HSk5pTHAwNkg1YyI7czo5OiJfcHJldmlvdXMiO2E6Mjp7czozOiJ1cmwiO3M6NDM6Imh0dHA6Ly9yZWpvaWNlLWdydWItaGVzaXRhdGUubmdyb2stZnJlZS5kZXYiO3M6NToicm91dGUiO047fXM6NjoiX2ZsYXNoIjthOjI6e3M6Mzoib2xkIjthOjA6e31zOjM6Im5ldyI7YTowOnt9fX0=', 1777112392),
('VjNAQKrDUpVm3IBTCXZCACaNSJ2mhUYV9Bh9inoP', NULL, '127.0.0.1', 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Mobile Safari/537.36', 'YTozOntzOjY6Il90b2tlbiI7czo0MDoieUNMdXI0OGVWTjR1cDI3c3J3aFNkV3V1eW1kZ0pjbDgyREd0YWxrQiI7czo5OiJfcHJldmlvdXMiO2E6Mjp7czozOiJ1cmwiO3M6NDM6Imh0dHA6Ly9yZWpvaWNlLWdydWItaGVzaXRhdGUubmdyb2stZnJlZS5kZXYiO3M6NToicm91dGUiO047fXM6NjoiX2ZsYXNoIjthOjI6e3M6Mzoib2xkIjthOjA6e31zOjM6Im5ldyI7YTowOnt9fX0=', 1777112166),
('wXwFj6EITNFWFi3XesCz6UCfNzZvUgPWeIsIsTBR', NULL, '127.0.0.1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36 Edg/147.0.0.0', 'YTozOntzOjY6Il90b2tlbiI7czo0MDoidHdRR1ZsV0lwWmphNm4zaHoycHBKbVdLOHN0RW1PT2x3TFAzekVESCI7czo5OiJfcHJldmlvdXMiO2E6Mjp7czozOiJ1cmwiO3M6NDM6Imh0dHA6Ly9yZWpvaWNlLWdydWItaGVzaXRhdGUubmdyb2stZnJlZS5kZXYiO3M6NToicm91dGUiO047fXM6NjoiX2ZsYXNoIjthOjI6e3M6Mzoib2xkIjthOjA6e31zOjM6Im5ldyI7YTowOnt9fX0=', 1777124744),
('X6aslYF58xhA9m1HftGUp2AIHzOzK56SRbh3bX5d', NULL, '127.0.0.1', 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Mobile Safari/537.36', 'YTozOntzOjY6Il90b2tlbiI7czo0MDoiZ21raFQ4NjBMbVpnUTNReDR3Ym14U1pOUk5pNUwzbXVHYVBvbXBBayI7czo5OiJfcHJldmlvdXMiO2E6Mjp7czozOiJ1cmwiO3M6NDM6Imh0dHA6Ly9yZWpvaWNlLWdydWItaGVzaXRhdGUubmdyb2stZnJlZS5kZXYiO3M6NToicm91dGUiO047fXM6NjoiX2ZsYXNoIjthOjI6e3M6Mzoib2xkIjthOjA6e31zOjM6Im5ldyI7YTowOnt9fX0=', 1777112388),
('xhKL1pFQzvHpm5qvHJxwWblTWdW42SLocn9v8fyw', NULL, '127.0.0.1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36 Edg/147.0.0.0', 'YTozOntzOjY6Il90b2tlbiI7czo0MDoiaVhSSlM5MGJmUndrWHVOMUFhZk1NeFJia2JVWkpINTFxRzhhU0ljOSI7czo5OiJfcHJldmlvdXMiO2E6Mjp7czozOiJ1cmwiO3M6NDM6Imh0dHA6Ly9yZWpvaWNlLWdydWItaGVzaXRhdGUubmdyb2stZnJlZS5kZXYiO3M6NToicm91dGUiO047fXM6NjoiX2ZsYXNoIjthOjI6e3M6Mzoib2xkIjthOjA6e31zOjM6Im5ldyI7YTowOnt9fX0=', 1777124750),
('Xz1hdZat5Tx0DlcO2CD8rybynvF7VcPtIG4h7K7T', NULL, '127.0.0.1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36 Edg/147.0.0.0', 'YTozOntzOjY6Il90b2tlbiI7czo0MDoicDRZTnhEcVQ4dlhpM0pMOG5FNnJEb1hyMnpDVE5VUjF6MHNTNXFFTyI7czo5OiJfcHJldmlvdXMiO2E6Mjp7czozOiJ1cmwiO3M6NDM6Imh0dHA6Ly9yZWpvaWNlLWdydWItaGVzaXRhdGUubmdyb2stZnJlZS5kZXYiO3M6NToicm91dGUiO047fXM6NjoiX2ZsYXNoIjthOjI6e3M6Mzoib2xkIjthOjA6e31zOjM6Im5ldyI7YTowOnt9fX0=', 1777124738),
('yKsuWk3Ko2Jr5S0dQUmMnHxltwE4ILVaSKCwXZex', NULL, '127.0.0.1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36 Edg/147.0.0.0', 'YTo0OntzOjY6Il90b2tlbiI7czo0MDoiRUt5dUNOY1Z2cG9BMEpmSVphRkpBTW5teUNsVGVuT0Rxb1ZCY2lXNCI7czo5OiJfcHJldmlvdXMiO2E6Mjp7czozOiJ1cmwiO3M6Mzc6Imh0dHA6Ly8xMjcuMC4wLjE6ODAwMC9pbnN0YWxsL2luc3RhbGwiO3M6NToicm91dGUiO3M6MTU6Imluc3RhbGwuaW5zdGFsbCI7fXM6NjoiX2ZsYXNoIjthOjI6e3M6Mzoib2xkIjthOjA6e31zOjM6Im5ldyI7YTowOnt9fXM6OToiaW5zdGFsbGVyIjthOjM6e3M6MTk6InJlcXVpcmVtZW50c19wYXNzZWQiO2I6MTtzOjExOiJlbnZpcm9ubWVudCI7YTo2OntzOjc6IkFQUF9VUkwiO3M6MjE6Imh0dHA6Ly8xMjcuMC4wLjE6ODg4OCI7czo3OiJEQl9IT1NUIjtzOjk6IjEyNy4wLjAuMSI7czo3OiJEQl9QT1JUIjtzOjQ6IjMzMDYiO3M6MTE6IkRCX0RBVEFCQVNFIjtzOjIwOiJvc2Rvb19pbnN0YWxsZXJfdGVzdCI7czoxMToiREJfVVNFUk5BTUUiO3M6NDoicm9vdCI7czoxMToiREJfUEFTU1dPUkQiO047fXM6NToiYWRtaW4iO2E6NDp7czoxMzoicGxhdGZvcm1fbmFtZSI7czo1OiJPU0RPTyI7czoxMDoiYWRtaW5fbmFtZSI7czo0OiJpbWFkIjtzOjExOiJhZG1pbl9lbWFpbCI7czoxNjoiYWRtaW5Ab3Nkb28udGVzdCI7czoxNDoiYWRtaW5fcGFzc3dvcmQiO3M6ODoib3Nkb28xMjMiO319fQ==', 1778096488),
('zSVurFmqs0rKK2N4EePVVS2Yv6IciFKnTKNkEBBE', NULL, '127.0.0.1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36 Edg/147.0.0.0', 'YTozOntzOjY6Il90b2tlbiI7czo0MDoiWXJXTlVxOTNoVE9LTTNtQmtWa2NHckJXcnh3V0NlUUlIRGt0alZmNSI7czo5OiJfcHJldmlvdXMiO2E6Mjp7czozOiJ1cmwiO3M6NDM6Imh0dHA6Ly9yZWpvaWNlLWdydWItaGVzaXRhdGUubmdyb2stZnJlZS5kZXYiO3M6NToicm91dGUiO047fXM6NjoiX2ZsYXNoIjthOjI6e3M6Mzoib2xkIjthOjA6e31zOjM6Im5ldyI7YTowOnt9fX0=', 1777124736);

-- --------------------------------------------------------

--
-- Table structure for table `settings`
--

CREATE TABLE `settings` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `restaurant_id` bigint(20) UNSIGNED NOT NULL,
  `name` varchar(255) DEFAULT NULL,
  `email` varchar(255) DEFAULT NULL,
  `phone` varchar(255) DEFAULT NULL,
  `whatsapp` varchar(255) DEFAULT NULL,
  `address` text DEFAULT NULL,
  `brand_name` varchar(255) DEFAULT NULL,
  `description` text DEFAULT NULL,
  `primary_color` varchar(255) NOT NULL DEFAULT '#0ea5e9',
  `secondary_color` varchar(255) NOT NULL DEFAULT '#0f172a',
  `logo_url` varchar(255) DEFAULT NULL,
  `accepts_orders` tinyint(1) NOT NULL DEFAULT 1,
  `enable_table_order` tinyint(1) NOT NULL DEFAULT 1,
  `enable_pickup` tinyint(1) NOT NULL DEFAULT 1,
  `enable_delivery` tinyint(1) NOT NULL DEFAULT 1,
  `opening_time` time DEFAULT NULL,
  `closing_time` time DEFAULT NULL,
  `use_schedule` tinyint(1) NOT NULL DEFAULT 1,
  `min_order` int(11) NOT NULL DEFAULT 0,
  `delivery_fee` int(11) NOT NULL DEFAULT 0,
  `delivery_price_per_km` decimal(10,4) DEFAULT NULL,
  `minimum_delivery_fee` decimal(10,2) DEFAULT NULL,
  `max_delivery_distance_km` decimal(10,2) DEFAULT NULL,
  `delivery_time` int(11) NOT NULL DEFAULT 30,
  `cash` tinyint(1) NOT NULL DEFAULT 1,
  `whish_money` tinyint(1) NOT NULL DEFAULT 1,
  `montypay_enabled` tinyint(1) NOT NULL DEFAULT 0,
  `montypay_merchant_id` varchar(255) DEFAULT NULL,
  `montypay_api_key` text DEFAULT NULL,
  `montypay_webhook_secret` text DEFAULT NULL,
  `monty_pay` tinyint(1) NOT NULL DEFAULT 0,
  `card_ready` tinyint(1) NOT NULL DEFAULT 0,
  `enable_map_picker` tinyint(1) NOT NULL DEFAULT 0,
  `enable_vat` tinyint(1) NOT NULL DEFAULT 0,
  `vat_percentage` decimal(6,4) NOT NULL DEFAULT 0.0000,
  `vat_label` varchar(120) DEFAULT NULL,
  `vat_included_in_prices` tinyint(1) NOT NULL DEFAULT 0,
  `google_maps_api_key` varchar(2048) DEFAULT NULL,
  `base_currency` varchar(10) NOT NULL DEFAULT 'USD',
  `secondary_currency` varchar(10) NOT NULL DEFAULT 'LBP',
  `show_secondary_currency` tinyint(1) NOT NULL DEFAULT 0,
  `exchange_rate` decimal(14,4) DEFAULT NULL,
  `receipt_width` varchar(8) NOT NULL DEFAULT '80',
  `show_receipt_logo` tinyint(1) NOT NULL DEFAULT 1,
  `auto_print_receipt` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `delivery_zones` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`delivery_zones`)),
  `auto_assign_delivery_orders` tinyint(1) NOT NULL DEFAULT 0,
  `manual_assign_delivery_orders` tinyint(1) NOT NULL DEFAULT 1,
  `driver_earning_mode` varchar(20) NOT NULL DEFAULT 'fixed',
  `driver_fixed_earning` decimal(10,2) NOT NULL DEFAULT 0.00,
  `driver_earning_percentage` decimal(8,2) NOT NULL DEFAULT 0.00
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `settings`
--

INSERT INTO `settings` (`id`, `restaurant_id`, `name`, `email`, `phone`, `whatsapp`, `address`, `brand_name`, `description`, `primary_color`, `secondary_color`, `logo_url`, `accepts_orders`, `enable_table_order`, `enable_pickup`, `enable_delivery`, `opening_time`, `closing_time`, `use_schedule`, `min_order`, `delivery_fee`, `delivery_price_per_km`, `minimum_delivery_fee`, `max_delivery_distance_km`, `delivery_time`, `cash`, `whish_money`, `montypay_enabled`, `montypay_merchant_id`, `montypay_api_key`, `montypay_webhook_secret`, `monty_pay`, `card_ready`, `enable_map_picker`, `enable_vat`, `vat_percentage`, `vat_label`, `vat_included_in_prices`, `google_maps_api_key`, `base_currency`, `secondary_currency`, `show_secondary_currency`, `exchange_rate`, `receipt_width`, `show_receipt_logo`, `auto_print_receipt`, `created_at`, `updated_at`, `delivery_zones`, `auto_assign_delivery_orders`, `manual_assign_delivery_orders`, `driver_earning_mode`, `driver_fixed_earning`, `driver_earning_percentage`) VALUES
(1, 1, 'Beirut Bites', 'beirutbites@osdoo.com', '76601523', '76601523', '', 'Beirut Bites', '', '#0ea5e9', '#0f172a', '/storage/restaurants/logos/SakaoX6a4RcvLMcHk58zfhFZ8YGLnyeOwTfVabuX.png', 1, 1, 1, 1, '08:00:00', '03:00:00', 1, 0, 0, 1.0000, 0.50, 8.00, 30, 1, 1, 0, NULL, NULL, NULL, 0, 0, 0, 1, 11.0000, 'VAT', 1, '', 'USD', 'LBP', 0, NULL, '80', 1, 1, '2026-04-22 14:12:45', '2026-05-01 09:00:56', NULL, 1, 0, 'fixed', 1.00, 0.00),
(6, 6, 'Cedar Table', 'owner@osdoo.demo', '03123456', '03123456', 'Gemmayze, Beirut', 'Cedar Table', 'A modern Lebanese kitchen demo with QR ordering, delivery, pickup, POS, and live order tracking.', '#0f766e', '#111827', '/storage/restaurants/logos/SPs1U8bCPAbnlw9sjA2uej3CChb2uMqw60JkNMmY.png', 1, 1, 1, 1, '08:00:00', '03:00:00', 0, 0, 2, 1.0000, 0.00, NULL, 30, 1, 1, 0, NULL, NULL, NULL, 0, 0, 0, 0, 0.0000, 'VAT', 0, '', 'USD', 'LBP', 0, NULL, '80', 1, 0, '2026-05-08 04:31:58', '2026-05-08 07:34:48', NULL, 0, 1, 'fixed', 0.00, 0.00),
(7, 7, 'Urban Basket', 'grocery@osdoo.demo', '03999000', '03999000', 'Hamra Street, Beirut', 'Urban Basket', 'A polished grocery demo with fresh produce, butchery, beauty, electronics, banners, sections, and promotions.', '#14b8a6', '#0f172a', '/storage/restaurants/logos/ttVv9amKJira7EGUpqOcK59FKuMcT3S26wVdz073.png', 1, 0, 1, 1, '08:00:00', '03:00:00', 0, 0, 3, 1.0000, 0.00, NULL, 35, 1, 1, 0, NULL, NULL, NULL, 0, 0, 0, 0, 0.0000, 'VAT', 0, '', 'USD', 'LBP', 0, NULL, '80', 0, 0, '2026-05-08 04:31:59', '2026-05-08 07:45:29', NULL, 0, 1, 'fixed', 0.00, 0.00),
(8, 8, 'Hybird Demo', 'hybird@osdoo.test', '01123456', '01123456', '', 'Hybird Demo', '', '#0ea5e9', '#0f172a', '/storage/restaurants/logos/qHzY8JvB1T8SWWwtCYUzskKLlpvsPB3oNBRUWIHB.jpg', 1, 1, 1, 1, '08:00:00', '23:00:00', 1, 0, 0, 1.0000, 0.00, NULL, 30, 1, 0, 0, NULL, NULL, NULL, 0, 0, 0, 0, 0.0000, 'VAT', 0, '', 'USD', 'LBP', 0, NULL, '80', 1, 0, '2026-05-02 12:49:21', '2026-05-03 18:10:16', NULL, 0, 1, 'fixed', 0.00, 0.00),
(9, 9, 'Market Kitchen', 'kitchen@osdoo.demo', '03444555', NULL, 'Mar Mikhael, Beirut', 'Market Kitchen', 'A hybrid demo business combining prepared meals, pantry products, delivery, pickup, and POS.', '#2563eb', '#111827', NULL, 1, 1, 1, 1, NULL, NULL, 0, 0, 4, NULL, NULL, NULL, 28, 1, 1, 0, NULL, NULL, NULL, 0, 0, 0, 0, 0.0000, NULL, 0, NULL, 'USD', 'LBP', 0, NULL, '80', 1, 0, '2026-05-08 04:32:01', '2026-05-08 04:32:01', NULL, 0, 1, 'fixed', 0.00, 0.00);

-- --------------------------------------------------------

--
-- Table structure for table `store_banners`
--

CREATE TABLE `store_banners` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `restaurant_id` bigint(20) UNSIGNED NOT NULL,
  `title` varchar(255) DEFAULT NULL,
  `image_path` varchar(255) NOT NULL,
  `placement` varchar(64) NOT NULL,
  `store_section_id` bigint(20) UNSIGNED DEFAULT NULL,
  `link_type` varchar(64) DEFAULT NULL,
  `link_value` varchar(2048) DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `sort_order` int(11) NOT NULL DEFAULT 0,
  `starts_at` timestamp NULL DEFAULT NULL,
  `ends_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `store_banners`
--

INSERT INTO `store_banners` (`id`, `restaurant_id`, `title`, `image_path`, `placement`, `store_section_id`, `link_type`, `link_value`, `is_active`, `sort_order`, `starts_at`, `ends_at`, `created_at`, `updated_at`) VALUES
(4, 7, 'FreshMart Hero', '/storage/store-banners/WAYLzRdNIJajWaAd3OPIwNuoyTDF2vzTwrXdWs6b.jpg', 'homepage_top', NULL, NULL, NULL, 1, 10, '2026-05-05 21:00:00', '2026-07-08 20:59:59', '2026-05-02 10:36:33', '2026-05-08 08:26:34'),
(5, 7, 'Midweek Market Picks', '/storage/store-banners/alPAGXAPAvkTStC6mVfqK4Pc5l7v2nDcr2b2t7cA.webp', 'homepage_between_sections', NULL, NULL, NULL, 1, 20, '2026-05-05 21:00:00', '2026-07-08 20:59:59', '2026-05-02 10:36:33', '2026-05-08 08:26:16'),
(6, 7, 'Category Spotlight', '/storage/store-banners/LSl0DjvDrRM2pKQ1RBG1K1ycUY2FVFh5LMNmqOBk.jpg', 'category_top', NULL, NULL, NULL, 1, 30, '2026-05-05 21:00:00', '2026-07-08 20:59:59', '2026-05-02 10:36:33', '2026-05-08 08:25:38'),
(7, 7, 'Deals After Section', '/storage/store-banners/zxZVvo4wW5xh9gW0s3zOmAKXW5SjJK1ITRkbNitF.png', 'section_after', 3, NULL, NULL, 1, 40, '2026-05-05 21:00:00', '2026-07-08 20:59:59', '2026-05-02 10:36:33', '2026-05-08 08:25:58'),
(8, 7, NULL, 'store-banners/H9hJCcIEDUanT64jdFS0wjqf1p4aO9qB1Exh3IpB.webp', 'homepage_top', NULL, NULL, NULL, 1, 0, NULL, NULL, '2026-05-02 12:24:11', '2026-05-02 12:24:11'),
(9, 9, 'Hybrid Commerce Hero', '/storage/demo/banners/hybrid-hero.svg', 'homepage_top', NULL, NULL, NULL, 1, 10, '2026-05-06 04:32:01', '2026-07-08 04:32:01', '2026-05-08 04:30:47', '2026-05-08 04:32:01');

-- --------------------------------------------------------

--
-- Table structure for table `store_sections`
--

CREATE TABLE `store_sections` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `restaurant_id` bigint(20) UNSIGNED NOT NULL,
  `title` varchar(255) NOT NULL,
  `subtitle` varchar(255) DEFAULT NULL,
  `type` enum('featured','category','custom') NOT NULL DEFAULT 'featured',
  `source_type` varchar(20) NOT NULL DEFAULT 'auto',
  `marketplace_category_id` bigint(20) UNSIGNED DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `sort_order` int(11) NOT NULL DEFAULT 0,
  `items_limit` smallint(5) UNSIGNED DEFAULT NULL,
  `layout` enum('horizontal','grid') NOT NULL DEFAULT 'horizontal',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `store_sections`
--

INSERT INTO `store_sections` (`id`, `restaurant_id`, `title`, `subtitle`, `type`, `source_type`, `marketplace_category_id`, `is_active`, `sort_order`, `items_limit`, `layout`, `created_at`, `updated_at`) VALUES
(2, 7, 'Fresh Chicken', 'Everyday poultry picks ready for today’s meals.', 'category', 'category', 19, 1, 10, 12, 'horizontal', '2026-05-02 10:36:33', '2026-05-02 10:36:33'),
(3, 7, 'Deals', 'Hot picks with active savings and fast add-to-cart appeal.', 'custom', 'manual', NULL, 1, 20, 12, 'horizontal', '2026-05-02 10:36:33', '2026-05-02 10:36:33'),
(4, 7, 'Most Popular', 'Best sellers shoppers keep reordering this week.', 'custom', 'manual', NULL, 1, 30, 12, 'horizontal', '2026-05-02 10:36:33', '2026-05-02 10:36:33'),
(5, 9, 'Ready for Tonight', 'Prepared meals and pantry add-ons that show hybrid commerce in one storefront.', 'custom', 'manual', NULL, 1, 10, 12, 'horizontal', '2026-05-08 04:30:47', '2026-05-08 04:30:47');

-- --------------------------------------------------------

--
-- Table structure for table `store_section_items`
--

CREATE TABLE `store_section_items` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `store_section_id` bigint(20) UNSIGNED NOT NULL,
  `item_id` bigint(20) UNSIGNED NOT NULL,
  `sort_order` int(11) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `store_section_items`
--

INSERT INTO `store_section_items` (`id`, `store_section_id`, `item_id`, `sort_order`) VALUES
(6, 3, 37, 30),
(7, 3, 40, 40),
(8, 4, 13, 10),
(9, 4, 19, 20),
(12, 4, 41, 50),
(13, 5, 51, 10),
(14, 5, 54, 20),
(15, 5, 53, 30),
(16, 5, 55, 40);

-- --------------------------------------------------------

--
-- Table structure for table `stories`
--

CREATE TABLE `stories` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `restaurant_id` bigint(20) UNSIGNED NOT NULL,
  `image` varchar(255) NOT NULL,
  `caption` varchar(255) DEFAULT NULL,
  `sort_order` int(10) UNSIGNED NOT NULL DEFAULT 0,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `expires_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `stories`
--

INSERT INTO `stories` (`id`, `restaurant_id`, `image`, `caption`, `sort_order`, `is_active`, `expires_at`, `created_at`, `updated_at`) VALUES
(4, 1, 'stories/qGIRDiUBuQnH8Z7BpTFSX1i5iWt8Jj4He2uAGJ4V.jpg', NULL, 0, 1, '2026-05-02 08:31:24', '2026-05-01 08:31:24', '2026-05-01 08:31:24'),
(5, 1, 'stories/M2irrXRjk2gGSB8XRYcUiUtXjuwDHUNz3B1fqJa6.png', 'we are here', 0, 1, '2026-05-02 08:35:13', '2026-05-01 08:35:13', '2026-05-01 08:35:13'),
(8, 9, '/storage/demo/stories/hybrid-counter.svg', 'Hybrid demo: meals, pantry kits, and POS in one business.', 10, 1, '2026-05-22 04:32:01', '2026-05-08 04:30:47', '2026-05-08 04:32:01');

-- --------------------------------------------------------

--
-- Table structure for table `stripe_webhook_events`
--

CREATE TABLE `stripe_webhook_events` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `event_id` varchar(255) NOT NULL,
  `event_type` varchar(255) DEFAULT NULL,
  `processed_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `subscriptions`
--

CREATE TABLE `subscriptions` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `restaurant_id` bigint(20) UNSIGNED NOT NULL,
  `plan_id` bigint(20) UNSIGNED NOT NULL,
  `start_date` datetime NOT NULL,
  `end_date` datetime NOT NULL,
  `status` varchar(32) NOT NULL DEFAULT 'active',
  `auto_renew` tinyint(1) NOT NULL DEFAULT 0,
  `payment_provider` varchar(32) DEFAULT NULL,
  `payment_status` varchar(32) DEFAULT NULL,
  `reminder_before_days` int(10) UNSIGNED NOT NULL DEFAULT 3,
  `stripe_customer_id` varchar(255) DEFAULT NULL,
  `stripe_subscription_id` varchar(255) DEFAULT NULL,
  `stripe_latest_invoice_id` varchar(255) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `subscriptions`
--

INSERT INTO `subscriptions` (`id`, `restaurant_id`, `plan_id`, `start_date`, `end_date`, `status`, `auto_renew`, `payment_provider`, `payment_status`, `reminder_before_days`, `stripe_customer_id`, `stripe_subscription_id`, `stripe_latest_invoice_id`, `created_at`, `updated_at`) VALUES
(2, 1, 3, '2026-04-23 16:34:20', '2026-05-23 16:34:20', 'active', 0, 'manual', 'paid', 3, NULL, NULL, NULL, '2026-04-23 13:34:20', '2026-04-23 13:34:20'),
(4, 6, 5, '2026-05-05 07:31:58', '2026-06-04 07:31:58', 'active', 0, 'manual', 'paid', 3, NULL, NULL, NULL, '2026-05-02 10:35:57', '2026-05-08 04:31:58'),
(5, 7, 6, '2026-05-03 07:32:00', '2026-06-02 07:32:00', 'active', 0, 'manual', 'paid', 3, NULL, NULL, NULL, '2026-05-02 10:36:33', '2026-05-08 04:32:00'),
(6, 8, 6, '2026-05-02 15:51:09', '2026-06-01 15:51:09', 'active', 0, 'manual', 'paid', 3, NULL, NULL, NULL, '2026-05-02 12:51:09', '2026-05-02 12:51:09'),
(7, 9, 6, '2026-05-04 07:32:01', '2026-06-03 07:32:01', 'active', 0, 'manual', 'paid', 3, NULL, NULL, NULL, '2026-05-08 04:30:47', '2026-05-08 04:32:01');

-- --------------------------------------------------------

--
-- Table structure for table `system_settings`
--

CREATE TABLE `system_settings` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `app_name` varchar(255) NOT NULL DEFAULT 'Osdoo',
  `support_email` varchar(255) DEFAULT NULL,
  `currency` varchar(10) NOT NULL DEFAULT 'USD',
  `timezone` varchar(255) NOT NULL DEFAULT 'UTC',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `system_settings`
--

INSERT INTO `system_settings` (`id`, `app_name`, `support_email`, `currency`, `timezone`, `created_at`, `updated_at`) VALUES
(1, 'Osdoo', NULL, 'USD', 'UTC', '2026-04-22 13:53:33', '2026-04-22 13:53:33');

-- --------------------------------------------------------

--
-- Table structure for table `table_sessions`
--

CREATE TABLE `table_sessions` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `restaurant_id` bigint(20) UNSIGNED NOT NULL,
  `restaurant_table_id` bigint(20) UNSIGNED NOT NULL,
  `order_id` bigint(20) UNSIGNED DEFAULT NULL,
  `status` enum('open','billed','paid','cancelled') NOT NULL DEFAULT 'open',
  `subtotal` decimal(12,2) DEFAULT NULL,
  `total` decimal(12,2) DEFAULT NULL,
  `ticket_data` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`ticket_data`)),
  `opened_at` timestamp NULL DEFAULT NULL,
  `closed_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `table_sessions`
--

INSERT INTO `table_sessions` (`id`, `restaurant_id`, `restaurant_table_id`, `order_id`, `status`, `subtotal`, `total`, `ticket_data`, `opened_at`, `closed_at`, `created_at`, `updated_at`) VALUES
(1, 1, 9, 39, 'paid', 7.00, 7.00, '{\"table_id\":9,\"delivery_type\":\"table\",\"table_label\":\"T2\",\"items\":[{\"id\":1,\"quantity\":1,\"selected_options\":[]}],\"discount_type\":\"fixed\",\"discount_value\":0,\"customer_id\":null,\"customer_name\":null,\"customer_phone\":null,\"customer_address\":null,\"delivery_notes\":null,\"notes\":null,\"subtotal\":7,\"total\":7,\"discount_amount\":0,\"vat_amount\":0.69}', '2026-04-28 14:54:50', '2026-04-28 14:55:01', '2026-04-28 14:54:50', '2026-04-28 14:55:01');

-- --------------------------------------------------------

--
-- Table structure for table `users`
--

CREATE TABLE `users` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `restaurant_id` bigint(20) UNSIGNED DEFAULT NULL,
  `name` varchar(255) NOT NULL,
  `email` varchar(255) NOT NULL,
  `phone` varchar(50) DEFAULT NULL,
  `email_verified_at` timestamp NULL DEFAULT NULL,
  `password` varchar(255) NOT NULL,
  `role` varchar(255) NOT NULL DEFAULT 'owner',
  `remember_token` varchar(100) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `is_available` tinyint(1) NOT NULL DEFAULT 1,
  `current_lat` decimal(10,7) DEFAULT NULL,
  `current_lng` decimal(10,7) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `users`
--

INSERT INTO `users` (`id`, `restaurant_id`, `name`, `email`, `phone`, `email_verified_at`, `password`, `role`, `remember_token`, `created_at`, `updated_at`, `is_active`, `is_available`, `current_lat`, `current_lng`) VALUES
(1, 1, 'Admin-Restaurant', 'beirutbites@osdoo.com', NULL, NULL, '$2y$12$6x5CGu1aIDYtr03gz4HTz.I2u.hAAqZgfFEf4TT0NzhE2rV5d4/Re', 'owner', NULL, '2026-04-22 14:12:45', '2026-04-22 14:12:45', 1, 1, NULL, NULL),
(2, NULL, 'admin', 'admin@osdoo.com', NULL, NULL, '$2y$12$kJHOHYc.AkR1fNat7EEs6e.L.jCwm3iyk0EjcFU2o1d448j8P4xxS', 'super_admin', NULL, '2026-04-22 15:14:13', '2026-04-22 15:14:13', 1, 1, NULL, NULL),
(3, NULL, 'Imad', 'ismarket@osdoo.com', NULL, NULL, '$2y$12$Fak6dq0cA3BVCF4d16cGL.5r8lxFZEjBuCNFNkVhRuiXe63BQClzq', 'owner', NULL, '2026-04-22 15:17:45', '2026-05-03 11:24:17', 1, 1, NULL, NULL),
(4, NULL, 'Admin-Store', 'admin-store@osdoo.com', NULL, NULL, '$2y$12$uRDxrMZ6g1UsZ03cmUtV0eVtKMbBAapmVu.iYYSq7L38eVyjtyMdy', 'owner', NULL, '2026-04-22 16:14:04', '2026-04-22 16:17:03', 1, 1, NULL, NULL),
(5, NULL, 'Admin Store', 'iselectronics@osdoo.com', NULL, NULL, '$2y$12$XoJyQ.TSlsHbTHrDB1XN9.PGnqvHFiqWspathxBaA0Cc2LsLAyJmi', 'owner', NULL, '2026-04-22 16:18:54', '2026-05-03 11:25:01', 1, 1, NULL, NULL),
(6, 1, 'Imad', 'imad@osdoo.com', '76601523', NULL, '$2y$12$XwWE/bsRIIPK3R6Atn6vZ.0oUHtaK4.ZORpXrzMtYGnMEg4P6giYi', 'driver', NULL, '2026-04-25 15:22:07', '2026-04-25 15:22:07', 1, 1, NULL, NULL),
(7, NULL, 'Imadsinno', 'imadsinno88@gmail.com', '76601523', NULL, '$2y$12$PkJpExHh4JLjEdOcvm.DCOl6571I2J623F0OKsIRb/GcHlu0YWn42', 'customer', NULL, '2026-04-25 16:37:00', '2026-04-25 18:57:39', 1, 1, NULL, NULL),
(8, NULL, 'Customer', 'customer@osdoo.com', '76601523', NULL, '$2y$12$QHpryKexLpnUZCSKU1IpZuDp2XJHCfqz0xeWxnvNaTk2J.vp9eE.2', 'customer', NULL, '2026-05-01 07:59:09', '2026-05-01 08:00:54', 1, 1, NULL, NULL),
(9, NULL, 'OSDOO Admin', 'admin@osdoo.test', '03000000', NULL, '$2y$12$82utr8VIoq3rkv5gpfnSXeeDmklX4ShNd/xIQEYScsVAiQqSgIKMy', 'admin', NULL, '2026-05-02 10:35:56', '2026-05-02 10:36:31', 1, 1, NULL, NULL),
(10, 6, 'OSDOO Demo Owner', 'owner@osdoo.test', '03123456', NULL, '$2y$12$olYXixQfLVuX4MWnnQes/Ovm3rspbfxCGiShYxHb4uRmSl1YcJMz6', 'owner', NULL, '2026-05-02 10:35:57', '2026-05-02 10:36:32', 1, 1, NULL, NULL),
(11, 7, 'FreshMart Demo Owner', 'grocery@osdoo.test', '03999000', NULL, '$2y$12$j008FmAijt4DJ3R0XdIvSO0J3FSf9OZtKc1IE9dalPgy0DIxOwGaC', 'owner', NULL, '2026-05-02 10:35:57', '2026-05-02 10:36:32', 1, 1, NULL, NULL),
(12, 8, 'Hybird Demo', 'hybird@osdoo.test', NULL, NULL, '$2y$12$M7ZBrZtMdmPkqCDi1pnklupyDJ.5L8iF.i.aQ9GR5diQd.5/pjCW6', 'owner', NULL, '2026-05-02 12:49:22', '2026-05-02 12:49:22', 1, 1, NULL, NULL),
(13, NULL, 'OSDOO Demo Admin', 'admin@osdoo.demo', '03000000', NULL, '$2y$12$bzhl1Op6Yatxbgx9/HHX8utKirbtipckyFeoNMFcnkyxaccsYN8Ki', 'admin', NULL, '2026-05-08 04:30:40', '2026-05-08 04:31:58', 1, 1, NULL, NULL),
(14, 6, 'Cedar Table Owner', 'owner@osdoo.demo', '03123456', NULL, '$2y$12$2qc4.NPoDaXiWdgDLpxDdui0mz0gIShP7rjwhE0/TizxeqleZg9sa', 'owner', NULL, '2026-05-08 04:30:42', '2026-05-08 04:31:58', 1, 1, NULL, NULL),
(15, 7, 'Urban Basket Owner', 'grocery@osdoo.demo', '03999000', NULL, '$2y$12$y7WO7SQ/PGYjvUd4GLS3N.3jmye/i7cv7mwBPt/GoOBzqb/SFzO82', 'owner', NULL, '2026-05-08 04:30:44', '2026-05-08 04:31:59', 1, 1, NULL, NULL),
(16, 6, 'Nour Demo Driver', 'driver@osdoo.demo', '03777888', NULL, '$2y$12$yFcIv.l82OQCUVswOc6A3uECjHn.Chp2O7woTJ8KxeVSpW3OhOQXa', 'driver', NULL, '2026-05-08 04:30:46', '2026-05-08 08:29:53', 1, 1, 33.8835478, 35.5042023);

--
-- Indexes for dumped tables
--

--
-- Indexes for table `addresses`
--
ALTER TABLE `addresses`
  ADD PRIMARY KEY (`id`),
  ADD KEY `addresses_user_id_foreign` (`user_id`);

--
-- Indexes for table `brands`
--
ALTER TABLE `brands`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `brands_restaurant_id_name_unique` (`restaurant_id`,`name`),
  ADD UNIQUE KEY `brands_restaurant_id_slug_unique` (`restaurant_id`,`slug`);

--
-- Indexes for table `cache`
--
ALTER TABLE `cache`
  ADD PRIMARY KEY (`key`),
  ADD KEY `cache_expiration_index` (`expiration`);

--
-- Indexes for table `cache_locks`
--
ALTER TABLE `cache_locks`
  ADD PRIMARY KEY (`key`),
  ADD KEY `cache_locks_expiration_index` (`expiration`);

--
-- Indexes for table `categories`
--
ALTER TABLE `categories`
  ADD PRIMARY KEY (`id`),
  ADD KEY `categories_restaurant_id_foreign` (`restaurant_id`);

--
-- Indexes for table `customers`
--
ALTER TABLE `customers`
  ADD PRIMARY KEY (`id`),
  ADD KEY `customers_restaurant_id_phone_index` (`restaurant_id`,`phone`),
  ADD KEY `customers_restaurant_id_email_index` (`restaurant_id`,`email`),
  ADD KEY `customers_restaurant_id_last_order_at_index` (`restaurant_id`,`last_order_at`),
  ADD KEY `customers_phone_index` (`phone`),
  ADD KEY `customers_email_index` (`email`);

--
-- Indexes for table `failed_jobs`
--
ALTER TABLE `failed_jobs`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `failed_jobs_uuid_unique` (`uuid`);

--
-- Indexes for table `items`
--
ALTER TABLE `items`
  ADD PRIMARY KEY (`id`),
  ADD KEY `items_restaurant_id_foreign` (`restaurant_id`),
  ADD KEY `items_category_id_foreign` (`category_id`),
  ADD KEY `items_brand_id_foreign` (`brand_id`),
  ADD KEY `items_marketplace_category_id_foreign` (`marketplace_category_id`);

--
-- Indexes for table `item_option_groups`
--
ALTER TABLE `item_option_groups`
  ADD PRIMARY KEY (`id`),
  ADD KEY `item_option_groups_item_id_foreign` (`item_id`),
  ADD KEY `item_option_groups_group_id_foreign` (`group_id`);

--
-- Indexes for table `jobs`
--
ALTER TABLE `jobs`
  ADD PRIMARY KEY (`id`),
  ADD KEY `jobs_queue_index` (`queue`);

--
-- Indexes for table `job_batches`
--
ALTER TABLE `job_batches`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `marketplace_categories`
--
ALTER TABLE `marketplace_categories`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `marketplace_categories_slug_unique` (`slug`),
  ADD KEY `marketplace_categories_scope_sort_idx` (`restaurant_id`,`parent_id`,`sort_order`),
  ADD KEY `marketplace_categories_parent_id_idx` (`parent_id`),
  ADD KEY `marketplace_categories_sort_order_idx` (`sort_order`),
  ADD KEY `marketplace_categories_is_global_index` (`is_global`);

--
-- Indexes for table `marketplace_category_overrides`
--
ALTER TABLE `marketplace_category_overrides`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `marketplace_category_override_unique` (`category_id`,`restaurant_id`),
  ADD KEY `marketplace_category_override_restaurant_idx` (`restaurant_id`,`category_id`);

--
-- Indexes for table `marketplace_promotions`
--
ALTER TABLE `marketplace_promotions`
  ADD PRIMARY KEY (`id`),
  ADD KEY `marketplace_promotions_item_id_foreign` (`item_id`),
  ADD KEY `marketplace_promotions_marketplace_category_id_foreign` (`marketplace_category_id`),
  ADD KEY `marketplace_promotions_brand_id_foreign` (`brand_id`),
  ADD KEY `marketplace_promotions_active_window_idx` (`restaurant_id`,`is_active`,`starts_at`,`ends_at`),
  ADD KEY `marketplace_promotions_scope_idx` (`restaurant_id`,`applies_to`);

--
-- Indexes for table `migrations`
--
ALTER TABLE `migrations`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `options`
--
ALTER TABLE `options`
  ADD PRIMARY KEY (`id`),
  ADD KEY `options_group_id_foreign` (`group_id`);

--
-- Indexes for table `option_groups`
--
ALTER TABLE `option_groups`
  ADD PRIMARY KEY (`id`),
  ADD KEY `option_groups_restaurant_id_foreign` (`restaurant_id`);

--
-- Indexes for table `orders`
--
ALTER TABLE `orders`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `orders_order_number_unique` (`order_number`),
  ADD UNIQUE KEY `orders_order_access_token_unique` (`order_access_token`),
  ADD KEY `orders_restaurant_id_foreign` (`restaurant_id`),
  ADD KEY `orders_customer_id_index` (`customer_id`),
  ADD KEY `orders_served_by_user_id_foreign` (`served_by_user_id`),
  ADD KEY `orders_user_id_foreign` (`user_id`),
  ADD KEY `orders_delivery_address_id_foreign` (`delivery_address_id`),
  ADD KEY `orders_assigned_driver_user_id_foreign` (`assigned_driver_user_id`);

--
-- Indexes for table `order_items`
--
ALTER TABLE `order_items`
  ADD PRIMARY KEY (`id`),
  ADD KEY `order_items_order_id_foreign` (`order_id`);

--
-- Indexes for table `order_item_options`
--
ALTER TABLE `order_item_options`
  ADD PRIMARY KEY (`id`),
  ADD KEY `order_item_options_order_item_id_foreign` (`order_item_id`);

--
-- Indexes for table `password_reset_tokens`
--
ALTER TABLE `password_reset_tokens`
  ADD PRIMARY KEY (`email`);

--
-- Indexes for table `payment_methods`
--
ALTER TABLE `payment_methods`
  ADD PRIMARY KEY (`id`),
  ADD KEY `payment_methods_restaurant_id_index` (`restaurant_id`);

--
-- Indexes for table `payment_transactions`
--
ALTER TABLE `payment_transactions`
  ADD PRIMARY KEY (`id`),
  ADD KEY `payment_transactions_restaurant_id_index` (`restaurant_id`),
  ADD KEY `payment_transactions_order_id_index` (`order_id`),
  ADD KEY `payment_transactions_payment_method_index` (`payment_method`),
  ADD KEY `payment_transactions_status_index` (`status`);

--
-- Indexes for table `personal_access_tokens`
--
ALTER TABLE `personal_access_tokens`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `personal_access_tokens_token_unique` (`token`),
  ADD KEY `personal_access_tokens_tokenable_type_tokenable_id_index` (`tokenable_type`,`tokenable_id`),
  ADD KEY `personal_access_tokens_expires_at_index` (`expires_at`);

--
-- Indexes for table `plans`
--
ALTER TABLE `plans`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `platform_settings`
--
ALTER TABLE `platform_settings`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `promo_codes`
--
ALTER TABLE `promo_codes`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `promo_codes_restaurant_id_code_unique` (`restaurant_id`,`code`),
  ADD KEY `promo_codes_restaurant_id_is_active_index` (`restaurant_id`,`is_active`),
  ADD KEY `promo_codes_expires_at_index` (`expires_at`);

--
-- Indexes for table `restaurants`
--
ALTER TABLE `restaurants`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `restaurants_slug_unique` (`slug`),
  ADD KEY `restaurants_marketplace_order_idx` (`is_sponsored`,`is_featured`,`listing_priority`);

--
-- Indexes for table `restaurant_tables`
--
ALTER TABLE `restaurant_tables`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `restaurant_tables_restaurant_id_label_unique` (`restaurant_id`,`label`),
  ADD KEY `restaurant_tables_restaurant_id_status_index` (`restaurant_id`,`status`),
  ADD KEY `restaurant_tables_status_index` (`status`);

--
-- Indexes for table `reviews`
--
ALTER TABLE `reviews`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `reviews_order_id_unique` (`order_id`),
  ADD KEY `reviews_customer_id_foreign` (`customer_id`),
  ADD KEY `reviews_restaurant_id_index` (`restaurant_id`);

--
-- Indexes for table `sessions`
--
ALTER TABLE `sessions`
  ADD PRIMARY KEY (`id`),
  ADD KEY `sessions_user_id_index` (`user_id`),
  ADD KEY `sessions_last_activity_index` (`last_activity`);

--
-- Indexes for table `settings`
--
ALTER TABLE `settings`
  ADD PRIMARY KEY (`id`),
  ADD KEY `settings_restaurant_id_foreign` (`restaurant_id`);

--
-- Indexes for table `store_banners`
--
ALTER TABLE `store_banners`
  ADD PRIMARY KEY (`id`),
  ADD KEY `store_banners_restaurant_id_placement_is_active_index` (`restaurant_id`,`placement`,`is_active`),
  ADD KEY `store_banners_restaurant_id_sort_order_index` (`restaurant_id`,`sort_order`),
  ADD KEY `store_banners_starts_at_index` (`starts_at`),
  ADD KEY `store_banners_ends_at_index` (`ends_at`),
  ADD KEY `store_banners_store_section_id_foreign` (`store_section_id`),
  ADD KEY `store_banners_rest_place_section_idx` (`restaurant_id`,`placement`,`store_section_id`);

--
-- Indexes for table `store_sections`
--
ALTER TABLE `store_sections`
  ADD PRIMARY KEY (`id`),
  ADD KEY `store_sections_marketplace_category_id_foreign` (`marketplace_category_id`),
  ADD KEY `store_sections_restaurant_id_is_active_sort_order_index` (`restaurant_id`,`is_active`,`sort_order`);

--
-- Indexes for table `store_section_items`
--
ALTER TABLE `store_section_items`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `store_section_items_store_section_id_item_id_unique` (`store_section_id`,`item_id`),
  ADD KEY `store_section_items_item_id_foreign` (`item_id`),
  ADD KEY `store_section_items_store_section_id_sort_order_index` (`store_section_id`,`sort_order`);

--
-- Indexes for table `stories`
--
ALTER TABLE `stories`
  ADD PRIMARY KEY (`id`),
  ADD KEY `stories_restaurant_id_is_active_index` (`restaurant_id`,`is_active`),
  ADD KEY `stories_expires_at_index` (`expires_at`);

--
-- Indexes for table `stripe_webhook_events`
--
ALTER TABLE `stripe_webhook_events`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `stripe_webhook_events_event_id_unique` (`event_id`);

--
-- Indexes for table `subscriptions`
--
ALTER TABLE `subscriptions`
  ADD PRIMARY KEY (`id`),
  ADD KEY `subscriptions_plan_id_foreign` (`plan_id`),
  ADD KEY `subscriptions_restaurant_id_status_end_date_index` (`restaurant_id`,`status`,`end_date`);

--
-- Indexes for table `system_settings`
--
ALTER TABLE `system_settings`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `table_sessions`
--
ALTER TABLE `table_sessions`
  ADD PRIMARY KEY (`id`),
  ADD KEY `table_sessions_restaurant_table_id_foreign` (`restaurant_table_id`),
  ADD KEY `table_sessions_order_id_foreign` (`order_id`),
  ADD KEY `table_sessions_rest_table_status_idx` (`restaurant_id`,`restaurant_table_id`,`status`),
  ADD KEY `table_sessions_status_index` (`status`);

--
-- Indexes for table `users`
--
ALTER TABLE `users`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `users_email_unique` (`email`),
  ADD KEY `users_restaurant_id_foreign` (`restaurant_id`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `addresses`
--
ALTER TABLE `addresses`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `brands`
--
ALTER TABLE `brands`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=21;

--
-- AUTO_INCREMENT for table `categories`
--
ALTER TABLE `categories`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=28;

--
-- AUTO_INCREMENT for table `customers`
--
ALTER TABLE `customers`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=17;

--
-- AUTO_INCREMENT for table `failed_jobs`
--
ALTER TABLE `failed_jobs`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `items`
--
ALTER TABLE `items`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=56;

--
-- AUTO_INCREMENT for table `item_option_groups`
--
ALTER TABLE `item_option_groups`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `jobs`
--
ALTER TABLE `jobs`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `marketplace_categories`
--
ALTER TABLE `marketplace_categories`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=30;

--
-- AUTO_INCREMENT for table `marketplace_category_overrides`
--
ALTER TABLE `marketplace_category_overrides`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `marketplace_promotions`
--
ALTER TABLE `marketplace_promotions`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT for table `migrations`
--
ALTER TABLE `migrations`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=102;

--
-- AUTO_INCREMENT for table `options`
--
ALTER TABLE `options`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `option_groups`
--
ALTER TABLE `option_groups`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `orders`
--
ALTER TABLE `orders`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=114;

--
-- AUTO_INCREMENT for table `order_items`
--
ALTER TABLE `order_items`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=116;

--
-- AUTO_INCREMENT for table `order_item_options`
--
ALTER TABLE `order_item_options`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `payment_methods`
--
ALTER TABLE `payment_methods`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=12;

--
-- AUTO_INCREMENT for table `payment_transactions`
--
ALTER TABLE `payment_transactions`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=21;

--
-- AUTO_INCREMENT for table `personal_access_tokens`
--
ALTER TABLE `personal_access_tokens`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=96;

--
-- AUTO_INCREMENT for table `plans`
--
ALTER TABLE `plans`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=7;

--
-- AUTO_INCREMENT for table `platform_settings`
--
ALTER TABLE `platform_settings`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `promo_codes`
--
ALTER TABLE `promo_codes`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `restaurants`
--
ALTER TABLE `restaurants`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=10;

--
-- AUTO_INCREMENT for table `restaurant_tables`
--
ALTER TABLE `restaurant_tables`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=15;

--
-- AUTO_INCREMENT for table `reviews`
--
ALTER TABLE `reviews`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=7;

--
-- AUTO_INCREMENT for table `settings`
--
ALTER TABLE `settings`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=10;

--
-- AUTO_INCREMENT for table `store_banners`
--
ALTER TABLE `store_banners`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=10;

--
-- AUTO_INCREMENT for table `store_sections`
--
ALTER TABLE `store_sections`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=6;

--
-- AUTO_INCREMENT for table `store_section_items`
--
ALTER TABLE `store_section_items`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=17;

--
-- AUTO_INCREMENT for table `stories`
--
ALTER TABLE `stories`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=9;

--
-- AUTO_INCREMENT for table `stripe_webhook_events`
--
ALTER TABLE `stripe_webhook_events`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `subscriptions`
--
ALTER TABLE `subscriptions`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=8;

--
-- AUTO_INCREMENT for table `system_settings`
--
ALTER TABLE `system_settings`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `table_sessions`
--
ALTER TABLE `table_sessions`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `users`
--
ALTER TABLE `users`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=17;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `addresses`
--
ALTER TABLE `addresses`
  ADD CONSTRAINT `addresses_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `brands`
--
ALTER TABLE `brands`
  ADD CONSTRAINT `brands_restaurant_id_foreign` FOREIGN KEY (`restaurant_id`) REFERENCES `restaurants` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `categories`
--
ALTER TABLE `categories`
  ADD CONSTRAINT `categories_restaurant_id_foreign` FOREIGN KEY (`restaurant_id`) REFERENCES `restaurants` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `customers`
--
ALTER TABLE `customers`
  ADD CONSTRAINT `customers_restaurant_id_foreign` FOREIGN KEY (`restaurant_id`) REFERENCES `restaurants` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `items`
--
ALTER TABLE `items`
  ADD CONSTRAINT `items_brand_id_foreign` FOREIGN KEY (`brand_id`) REFERENCES `brands` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `items_category_id_foreign` FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `items_marketplace_category_id_foreign` FOREIGN KEY (`marketplace_category_id`) REFERENCES `marketplace_categories` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `items_restaurant_id_foreign` FOREIGN KEY (`restaurant_id`) REFERENCES `restaurants` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `item_option_groups`
--
ALTER TABLE `item_option_groups`
  ADD CONSTRAINT `item_option_groups_group_id_foreign` FOREIGN KEY (`group_id`) REFERENCES `option_groups` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `item_option_groups_item_id_foreign` FOREIGN KEY (`item_id`) REFERENCES `items` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `marketplace_categories`
--
ALTER TABLE `marketplace_categories`
  ADD CONSTRAINT `marketplace_categories_parent_id_foreign` FOREIGN KEY (`parent_id`) REFERENCES `marketplace_categories` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `marketplace_categories_restaurant_id_foreign` FOREIGN KEY (`restaurant_id`) REFERENCES `restaurants` (`id`) ON DELETE SET NULL;

--
-- Constraints for table `marketplace_category_overrides`
--
ALTER TABLE `marketplace_category_overrides`
  ADD CONSTRAINT `marketplace_category_overrides_category_id_foreign` FOREIGN KEY (`category_id`) REFERENCES `marketplace_categories` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `marketplace_category_overrides_restaurant_id_foreign` FOREIGN KEY (`restaurant_id`) REFERENCES `restaurants` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `marketplace_promotions`
--
ALTER TABLE `marketplace_promotions`
  ADD CONSTRAINT `marketplace_promotions_brand_id_foreign` FOREIGN KEY (`brand_id`) REFERENCES `brands` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `marketplace_promotions_item_id_foreign` FOREIGN KEY (`item_id`) REFERENCES `items` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `marketplace_promotions_marketplace_category_id_foreign` FOREIGN KEY (`marketplace_category_id`) REFERENCES `marketplace_categories` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `marketplace_promotions_restaurant_id_foreign` FOREIGN KEY (`restaurant_id`) REFERENCES `restaurants` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `options`
--
ALTER TABLE `options`
  ADD CONSTRAINT `options_group_id_foreign` FOREIGN KEY (`group_id`) REFERENCES `option_groups` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `option_groups`
--
ALTER TABLE `option_groups`
  ADD CONSTRAINT `option_groups_restaurant_id_foreign` FOREIGN KEY (`restaurant_id`) REFERENCES `restaurants` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `orders`
--
ALTER TABLE `orders`
  ADD CONSTRAINT `orders_assigned_driver_user_id_foreign` FOREIGN KEY (`assigned_driver_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `orders_customer_id_foreign` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `orders_delivery_address_id_foreign` FOREIGN KEY (`delivery_address_id`) REFERENCES `addresses` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `orders_restaurant_id_foreign` FOREIGN KEY (`restaurant_id`) REFERENCES `restaurants` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `orders_served_by_user_id_foreign` FOREIGN KEY (`served_by_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `orders_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL;

--
-- Constraints for table `order_items`
--
ALTER TABLE `order_items`
  ADD CONSTRAINT `order_items_order_id_foreign` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `order_item_options`
--
ALTER TABLE `order_item_options`
  ADD CONSTRAINT `order_item_options_order_item_id_foreign` FOREIGN KEY (`order_item_id`) REFERENCES `order_items` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `payment_methods`
--
ALTER TABLE `payment_methods`
  ADD CONSTRAINT `payment_methods_restaurant_id_foreign` FOREIGN KEY (`restaurant_id`) REFERENCES `restaurants` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `payment_transactions`
--
ALTER TABLE `payment_transactions`
  ADD CONSTRAINT `payment_transactions_order_id_foreign` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `payment_transactions_restaurant_id_foreign` FOREIGN KEY (`restaurant_id`) REFERENCES `restaurants` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `promo_codes`
--
ALTER TABLE `promo_codes`
  ADD CONSTRAINT `promo_codes_restaurant_id_foreign` FOREIGN KEY (`restaurant_id`) REFERENCES `restaurants` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `restaurant_tables`
--
ALTER TABLE `restaurant_tables`
  ADD CONSTRAINT `restaurant_tables_restaurant_id_foreign` FOREIGN KEY (`restaurant_id`) REFERENCES `restaurants` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `reviews`
--
ALTER TABLE `reviews`
  ADD CONSTRAINT `reviews_customer_id_foreign` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `reviews_order_id_foreign` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `reviews_restaurant_id_foreign` FOREIGN KEY (`restaurant_id`) REFERENCES `restaurants` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `settings`
--
ALTER TABLE `settings`
  ADD CONSTRAINT `settings_restaurant_id_foreign` FOREIGN KEY (`restaurant_id`) REFERENCES `restaurants` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `store_banners`
--
ALTER TABLE `store_banners`
  ADD CONSTRAINT `store_banners_restaurant_id_foreign` FOREIGN KEY (`restaurant_id`) REFERENCES `restaurants` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `store_banners_store_section_id_foreign` FOREIGN KEY (`store_section_id`) REFERENCES `store_sections` (`id`) ON DELETE SET NULL;

--
-- Constraints for table `store_sections`
--
ALTER TABLE `store_sections`
  ADD CONSTRAINT `store_sections_marketplace_category_id_foreign` FOREIGN KEY (`marketplace_category_id`) REFERENCES `marketplace_categories` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `store_sections_restaurant_id_foreign` FOREIGN KEY (`restaurant_id`) REFERENCES `restaurants` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `store_section_items`
--
ALTER TABLE `store_section_items`
  ADD CONSTRAINT `store_section_items_item_id_foreign` FOREIGN KEY (`item_id`) REFERENCES `items` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `store_section_items_store_section_id_foreign` FOREIGN KEY (`store_section_id`) REFERENCES `store_sections` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `stories`
--
ALTER TABLE `stories`
  ADD CONSTRAINT `stories_restaurant_id_foreign` FOREIGN KEY (`restaurant_id`) REFERENCES `restaurants` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `subscriptions`
--
ALTER TABLE `subscriptions`
  ADD CONSTRAINT `subscriptions_plan_id_foreign` FOREIGN KEY (`plan_id`) REFERENCES `plans` (`id`),
  ADD CONSTRAINT `subscriptions_restaurant_id_foreign` FOREIGN KEY (`restaurant_id`) REFERENCES `restaurants` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `table_sessions`
--
ALTER TABLE `table_sessions`
  ADD CONSTRAINT `table_sessions_order_id_foreign` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `table_sessions_restaurant_id_foreign` FOREIGN KEY (`restaurant_id`) REFERENCES `restaurants` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `table_sessions_restaurant_table_id_foreign` FOREIGN KEY (`restaurant_table_id`) REFERENCES `restaurant_tables` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `users`
--
ALTER TABLE `users`
  ADD CONSTRAINT `users_restaurant_id_foreign` FOREIGN KEY (`restaurant_id`) REFERENCES `restaurants` (`id`) ON DELETE SET NULL;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
