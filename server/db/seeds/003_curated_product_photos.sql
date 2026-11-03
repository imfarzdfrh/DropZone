-- Curated real photographs of exact models. IMAGE RIGHTS: check manifest before production.
-- Safe to re-run: never overwrite photos uploaded by admin.
-- Requires migration 003_product_media_gallery.sql (image_urls JSONB).
BEGIN;
WITH photos (slug, url) AS (
  VALUES
  ('sony-playstation-5-slim-disc-edition', 'https://commons.wikimedia.org/wiki/Special:FilePath/Playstation_5_mod%C3%A8le_slim_(%C3%A9dition_standard_avec_lecteur_de_disque_amovible.png?width=960'),
  ('sony-playstation-5-pro', 'https://commons.wikimedia.org/wiki/Special:FilePath/PlayStation_5_Pro_no_disc_drive.jpg?width=960'),
  ('sony-playstation-4-slim', 'https://commons.wikimedia.org/wiki/Special:FilePath/Sony_PlayStation_4_Slim.jpg?width=960'),
  ('sony-playstation-4-pro', 'https://commons.wikimedia.org/wiki/Special:FilePath/Sony-PlayStation4-Pro-Console-FL.jpg?width=960'),
  ('microsoft-xbox-series-x-1tb', 'https://commons.wikimedia.org/wiki/Special:FilePath/Xbox_Series_(X).jpg?width=960'),
  ('microsoft-xbox-series-s-512gb', 'https://commons.wikimedia.org/wiki/Special:FilePath/Xbox_Series_S_with_controller.jpg?width=960'),
  ('nintendo-nintendo-switch-2', 'https://commons.wikimedia.org/wiki/Special:FilePath/Nintendo_Switch_2.jpg?width=960'),
  ('nintendo-nintendo-switch-oled', 'https://commons.wikimedia.org/wiki/Special:FilePath/Switch_oled_console.jpg?width=960'),
  ('valve-steam-deck-oled-512gb', 'https://commons.wikimedia.org/wiki/Special:FilePath/Steam_Deck_OLED_framsida_hemsk%C3%A4rm.jpg?width=960'),
  ('sony-dualsense-wireless-controller', 'https://commons.wikimedia.org/wiki/Special:FilePath/KontrolerDualSense.jpg?width=960'),
  ('microsoft-xbox-elite-wireless-controller-series-2', 'https://commons.wikimedia.org/wiki/Special:FilePath/Xbox_One_Elite_Wireless_Controller_Series_2_(Model_1797).jpg?width=960'),
  ('logitech-g29-driving-force-racing-wheel', 'https://commons.wikimedia.org/wiki/Special:FilePath/Logitech_G29_steering_wheel.jpg?width=960'),
  ('sony-playstation-vr2', 'https://commons.wikimedia.org/wiki/Special:FilePath/PlayStation_VR2.jpg?width=960'),
  ('meta-quest-3', 'https://commons.wikimedia.org/wiki/Special:FilePath/Meta_Quest_3_front_View.jpg?width=960'),
  ('asus-tuf-gaming-vg27aq3a', 'https://dlcdnwebimgs.asus.com/gain/b6351479-db37-4f8e-9311-be37b14b01ae/'),
  ('sony-dualsense-edge-wireless-controller', 'https://commons.wikimedia.org/wiki/Special:FilePath/DualSense_Edge_Controller.jpg?width=960'),
  ('nintendo-nintendo-switch-2-pro-controller', 'https://commons.wikimedia.org/wiki/Special:FilePath/Nintendo_Switch_2_Pro_Controller.jpg?width=960'),
  ('meta-quest-3s', 'https://commons.wikimedia.org/wiki/Special:FilePath/Meta_Quest_3s_with_controllers.jpg?width=960')
)
UPDATE commerce_products AS p
SET image_url = photos.url,
    image_urls = jsonb_build_array(photos.url),
    updated_at = now()
FROM photos
WHERE p.slug = photos.slug
  AND p.image_url IS NULL
  AND (p.image_urls IS NULL OR p.image_urls = '[]'::jsonb);
COMMIT;
