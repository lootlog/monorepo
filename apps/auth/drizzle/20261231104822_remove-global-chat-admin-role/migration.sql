UPDATE "user"
SET "role" = COALESCE(NULLIF(array_to_string(array_remove(string_to_array("role", ','), 'global-chat-admin'), ','), ''), 'user')
WHERE 'global-chat-admin' = ANY(string_to_array("role", ','));
