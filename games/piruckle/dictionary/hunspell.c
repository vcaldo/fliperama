// Small synchronous Node-API bridge to Alpine's libhunspell. The VERO
// dictionary uses Latin-1, while en_US expects UTF-8. Never invoke a shell
// with message text, and keep just one handle per dictionary.
#include <node_api.h>
#include <hunspell/hunspell.h>
#include <string.h>

static Hunhandle *pt, *en;

static void close_dictionaries(void *data) {
  Hunspell_destroy(pt);
  Hunspell_destroy(en);
}

static napi_value spell(napi_env env, napi_callback_info info) {
  size_t argc = 1, size = 0;
  napi_value value, result;
  char utf8[65], latin[17];
  if (napi_get_cb_info(env, info, &argc, &value, NULL, NULL) != napi_ok || !argc ||
      napi_get_value_string_utf8(env, value, NULL, 0, &size) != napi_ok || size > 64 ||
      napi_get_value_string_latin1(env, value, NULL, 0, &size) != napi_ok || size > 16) {
    napi_throw_type_error(env, NULL, "Palavra inválida");
    return NULL;
  }
  napi_get_value_string_utf8(env, value, utf8, sizeof(utf8), NULL);
  napi_get_value_string_latin1(env, value, latin, sizeof(latin), NULL);
  napi_get_boolean(env, Hunspell_spell(pt, latin) || Hunspell_spell(en, utf8), &result);
  return result;
}

#define DICT "/usr/share/hunspell/"
NAPI_MODULE_INIT() {
  pt = Hunspell_create(DICT "pt_BR.aff", DICT "pt_BR.dic");
  en = Hunspell_create(DICT "en_US.aff", DICT "en_US.dic");
  if (!pt || !en || strcmp(Hunspell_get_dic_encoding(pt), "ISO8859-1") ||
      strcmp(Hunspell_get_dic_encoding(en), "UTF-8")) {
    napi_throw_error(env, NULL, "Dicionários do Piruckle indisponíveis");
    return NULL;
  }
  napi_add_env_cleanup_hook(env, close_dictionaries, NULL);
  napi_value fn;
  napi_create_function(env, "spell", NAPI_AUTO_LENGTH, spell, NULL, &fn);
  return fn;
}
