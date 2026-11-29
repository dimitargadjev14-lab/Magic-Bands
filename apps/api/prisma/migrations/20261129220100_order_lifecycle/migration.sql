ALTER TABLE "ShopOrder" DROP CONSTRAINT "ShopOrder_status_check",
ADD CONSTRAINT "ShopOrder_status_check" CHECK ("status" IN ('pending','confirmed','preparing','shipped','delivered','cancelled','expired','returned')),
DROP CONSTRAINT "ShopOrder_shipmentStatus_check",
ADD CONSTRAINT "ShopOrder_shipmentStatus_check" CHECK ("shipmentStatus" IN ('unprepared','uncertain','ready','prepared','shipped','delivered','returned'));
