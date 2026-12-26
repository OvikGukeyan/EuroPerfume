-- Preserve existing campaign-specific statuses, adding only the approved Christmas campaign.
BEGIN;
SET LOCAL lock_timeout = '2s';
ALTER TABLE public."MarketingCampaign"
  DROP CONSTRAINT "MarketingCampaign_status_check",
  ADD CONSTRAINT "MarketingCampaign_status_check" CHECK (
    status IN ('DRAFT','ACTIVE','PAUSED','DONE') OR
    (id IN ('e189e2b9-45af-4944-afe8-aa4af7469026','c50ac5a5-397a-4dde-9f2c-35e5bfc724aa') AND status = 'SUBSCRIBER_ONLY')
  );
ALTER TABLE public."MarketingDelivery"
  DROP CONSTRAINT "MarketingDelivery_status_check",
  ADD CONSTRAINT "MarketingDelivery_status_check" CHECK (
    status IN ('QUEUED','SENDING','SENT','FAILED') OR
    ("campaignId" IN ('e189e2b9-45af-4944-afe8-aa4af7469026','c50ac5a5-397a-4dde-9f2c-35e5bfc724aa') AND status IN ('SKIPPED','UNKNOWN'))
  );
COMMIT;
