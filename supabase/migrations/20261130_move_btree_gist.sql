-- Keep the relocatable GiST operator extension outside the exposed public schema.
alter extension btree_gist set schema extensions;
