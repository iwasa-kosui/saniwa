import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.PrintStream;
import java.io.Serializable;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.lang.reflect.ParameterizedType;
import java.lang.reflect.Proxy;
import java.lang.reflect.RecordComponent;
import java.lang.reflect.Type;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.GeneralSecurityException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.Objects;
import saniwa.runtime.Bytes;
import saniwa.runtime.Ints;
import saniwa.runtime.Option;
import saniwa.runtime.Result;
import saniwa.runtime.ValueList;
import saniwa.runtime.ValueMap;
import saniwa.runtime.ValueSet;
import saniwa.session.AccountId;
import saniwa.session.ClientCredentials;
import saniwa.session.ClientId;
import saniwa.session.ClientRegistration;
import saniwa.session.ClientSecret;
import saniwa.session.CodeVerifier;
import saniwa.session.Config;
import saniwa.session.Consent;
import saniwa.session.Duration;
import saniwa.session.Externs;
import saniwa.session.OpSettings;
import saniwa.session.PkceRequirement;
import saniwa.session.RedirectUri;
import saniwa.session.ServerUri;
import saniwa.session.ScopeToken;
import saniwa.session.SessionProvider;
import saniwa.session.SessionService;
import saniwa.session.SessionState;
import saniwa.session.StandardExterns;
import saniwa.session.StateTables;
import saniwa.std.StandardFunctions;
import saniwa.storage.Codec;
import saniwa.storage.JdbcDialect;
import saniwa.storage.JdbcEntryDb;
import saniwa.storage.MapTable;
import saniwa.storage.SetTable;
import saniwa.storage.StoredValueException;

/**
 * 差分テストの相手。標準入力の1行を1回の呼び出しとし、結果を1行で返す。形式は tests/support/wire.ts を参照。
 *
 * <p>外部関数には、生成した標準の実装を使う。
 */
public final class Harness {
  private final Map<String, Object> enums;
  private final Map<String, Method> methods = new HashMap<>();
  private final Map<String, Object> providers = new HashMap<>();
  private final List<Class<?>> constants = new ArrayList<>();
  private final List<Object> configs = new ArrayList<>();

  private Harness(Map<String, Object> setup) throws ReflectiveOperationException {
    this.enums = object(setup.get("enums"));
    for (Object name : array(setup.get("providers"))) register(Class.forName((String) name));
  }

  public static void main(String[] args) throws GeneralSecurityException, IOException, ReflectiveOperationException {
    Harness harness = new Harness(object(Json.parse(Files.readString(Path.of(args[0])))));
    BufferedReader in = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.UTF_8));
    PrintStream out = new PrintStream(System.out, false, StandardCharsets.UTF_8);
    for (String line = in.readLine(); line != null; line = in.readLine()) {
      out.append(Json.write(harness.respond(object(Json.parse(line))))).append('\n');
    }
    out.flush();
  }

  private void register(Class<?> type) throws ReflectiveOperationException {
    String prefix = type.getPackageName() + ".";
    Class<?> externsType = Class.forName(prefix + "Externs");
    Class<?> configType = Class.forName(prefix + "Config");
    Object externs = Class.forName(prefix + "StandardExterns").getConstructor().newInstance();
    Object config = configType.getMethod("forModelChecking").invoke(null);
    Object provider = type.getConstructor(externsType, configType).newInstance(externs, config);
    constants.add(type);
    configs.add(config);
    for (Method method : type.getDeclaredMethods()) {
      if (!Modifier.isPublic(method.getModifiers())) continue;
      if (methods.put(method.getName(), method) != null) throw new IllegalStateException("関数の名前が重なっています: " + method.getName());
      providers.put(method.getName(), provider);
    }
  }

  private Map<String, Object> respond(Map<String, Object> request) throws GeneralSecurityException, ReflectiveOperationException {
    String name = (String) request.get("fn");
    List<Object> args = array(request.get("args"));
    return switch (name) {
      case "$functions" -> ok(list(methods.keySet().stream().sorted().toList()));
      case "$constant" -> ok(encode(constant((String) args.get(0))));
      case "$definition" -> ok(encode(definition((String) args.get(0), args.get(1))));
      case "$accepts" -> ok(accepts(Class.forName((String) args.get(0)), args.get(1)));
      case "$uri" -> ok(encode(StandardFunctions.parseUri((String) args.get(0))));
      case "$scenario" -> ok(list(StandardScenarios.run((String) args.get(0))));
      case "$storage" -> ok(list(StorageScenarios.run((String) args.get(0))));
      case "$http" -> ok(list(HttpScenarios.run((String) args.get(0))));
      case "$json" -> ok(list(args.stream().map(text -> HttpScenarios.rewritten((String) text)).toList()));
      case "$path" -> ok(HttpScenarios.statusAt((String) args.get(0), (String) args.get(1)));
      case "$sqlite" -> {
        List<String> given = args.stream().map(String.class::cast).toList();
        yield ok(list(StorageScenarios.runOnSqlite(given.get(0), given.get(1), given.get(2), given.get(3), given.get(4))));
      }
      case "$issuedRows" -> ok(Map.of("list", StorageScenarios.issuedRows()));
      case "$exchangeRows" -> ok(list(StorageScenarios.exchangeRows(array(args.get(0)).stream().map(Harness::array).toList(), (String) args.get(1))));
      case "$sql" -> ok(list(sql()));
      case "$write" -> ok(codec(args).write(decode(table((String) args.get(0)).getActualTypeArguments()[position(args)], args.get(2))));
      case "$read" -> read(codec(args), (String) args.get(2));
      case "$checks" -> ok(list(Checks.failures()));
      default -> invoke(name, args);
    };
  }

  private Map<String, Object> invoke(String name, List<Object> args) throws ReflectiveOperationException {
    Method method = methods.get(name);
    if (method == null) throw new IllegalStateException("関数がありません: " + name);
    Type[] types = method.getGenericParameterTypes();
    if (types.length != args.size()) throw new IllegalStateException("引数の数が違います: " + name);
    Object[] values = new Object[types.length];
    for (int i = 0; i < types.length; i += 1) values[i] = decode(types[i], args.get(i));
    try {
      return ok(encode(method.invoke(providers.get(name), values)));
    } catch (InvocationTargetException e) {
      if (e.getCause() instanceof RuntimeException cause) return Map.of("error", cause.toString());
      throw e;
    }
  }

  private Map<String, Object> read(Codec<Object> codec, String text) throws ReflectiveOperationException {
    try {
      return ok(encode(codec.read(text)));
    } catch (StoredValueException e) {
      return Map.of("error", e.getMessage());
    }
  }

  /** SQLite で実行する SQL。最初の2つは、表の作成と書き込み。 */
  private static List<String> sql() throws ReflectiveOperationException {
    List<String> found = new ArrayList<>(List.of(JdbcDialect.SQLITE.createTable(), JdbcDialect.SQLITE.upsert()));
    for (String name : List.of("READ", "READ_ALL", "REMOVE")) {
      var field = JdbcEntryDb.class.getDeclaredField(name);
      field.setAccessible(true);
      found.add((String) field.get(null));
    }
    List<String> begun = new ArrayList<>();
    Object statement = Proxy.newProxyInstance(Harness.class.getClassLoader(), new Class<?>[] {java.sql.Statement.class}, (self, method, args) -> {
      if (method.getName().equals("executeUpdate")) begun.add((String) args[0]);
      return method.getReturnType() == int.class ? 0 : null;
    });
    Object connection = Proxy.newProxyInstance(Harness.class.getClassLoader(), new Class<?>[] {java.sql.Connection.class}, (self, method, args) -> statement);
    try {
      JdbcDialect.SQLITE.begin((java.sql.Connection) connection);
    } catch (java.sql.SQLException e) {
      throw new IllegalStateException(e);
    }
    found.addAll(begun);
    return found;
  }

  private static int position(List<Object> args) {
    return args.get(1).equals("value") ? 1 : 0;
  }

  private static java.lang.reflect.Field tableField(String name) {
    return Arrays.stream(StateTables.class.getFields()).filter(field -> canonical(field.getName()).equals(canonical(name))).findFirst().orElseThrow();
  }

  private static ParameterizedType table(String name) {
    return (ParameterizedType) tableField(name).getGenericType();
  }

  /** 状態変数の名前と、key か value を受け取り、その変換を返す。 */
  @SuppressWarnings("unchecked")
  private static Codec<Object> codec(List<Object> args) throws ReflectiveOperationException {
    return switch (tableField((String) args.get(0)).get(null)) {
      case SetTable<?> table -> (Codec<Object>) table.item();
      case MapTable<?, ?> table -> (Codec<Object>) (position(args) == 0 ? table.key() : table.value());
      default -> throw new IllegalStateException("表ではありません: " + args);
    };
  }

  private Object constant(String name) throws ReflectiveOperationException {
    for (Object config : configs) {
      for (RecordComponent component : config.getClass().getRecordComponents()) {
        if (component.getName().equals(name)) return component.getAccessor().invoke(config);
      }
    }
    for (Class<?> type : constants) {
      for (var field : type.getFields()) {
        if (canonical(field.getName()).equals(canonical(name))) return field.get(null);
      }
    }
    throw new IllegalStateException("定数がありません: " + name);
  }

  private Object definition(String ruleType, Object rule) throws ReflectiveOperationException {
    Class<?> type = Class.forName(ruleType);
    return Class.forName(ruleType + "Definitions").getMethod("of", type).invoke(null, decode(type, rule));
  }

  /** 値の型の parse と of の結果が一致することを確かめ、受け入れたかを返す。 */
  private boolean accepts(Class<?> type, Object wire) throws ReflectiveOperationException {
    Method of = factory(type);
    if (of == null) throw new IllegalStateException("値の型ではありません: " + type);
    Class<?> parameter = of.getParameterTypes()[0];
    Object value = wire == null ? null : decode(parameter, wire);
    boolean parsed = value == null && parameter.isPrimitive()
        ? false
        : type.getMethod("parse", parameter).invoke(null, value) instanceof Result.Ok<?, ?>;
    boolean created = value == null && parameter.isPrimitive() ? false : succeeds(of, value);
    if (parsed != created) throw new IllegalStateException(type + " の parse と of の結果が違います: " + wire);
    if (type.isRecord() && !(value == null && parameter.isPrimitive())) {
      var constructor = type.getConstructor(parameter);
      boolean constructed = true;
      try {
        constructor.newInstance(value);
      } catch (InvocationTargetException e) {
        constructed = false;
      }
      if (constructed != created) throw new IllegalStateException(type + " の構築子と of の結果が違います: " + wire);
    } else if (!type.isRecord() && type.getConstructors().length > 0) {
      throw new IllegalStateException(type + " に公開された構築子があります");
    }
    return parsed;
  }

  private static boolean succeeds(Method method, Object value) throws ReflectiveOperationException {
    try {
      method.invoke(null, value);
      return true;
    } catch (InvocationTargetException e) {
      if (e.getCause() instanceof IllegalArgumentException) return false;
      throw e;
    }
  }

  private Object decode(Type type, Object wire) throws ReflectiveOperationException {
    if (type instanceof ParameterizedType generic) return decodeGeneric((Class<?>) generic.getRawType(), generic.getActualTypeArguments(), wire);
    Class<?> raw = (Class<?>) type;
    if (raw == long.class || raw == Long.class || raw == boolean.class || raw == Boolean.class || raw == String.class) return Objects.requireNonNull(wire);
    if (raw == Bytes.class) return Bytes.of(HexFormat.of().parseHex((String) object(wire).get("bytes")));
    if (raw.isEnum()) return raw.getEnumConstants()[array(enums.get(raw.getName())).indexOf(object(wire).get("tag"))];
    Method factory = factory(raw);
    if (factory != null) return factory.invoke(null, decode(factory.getParameterTypes()[0], wire));
    if (raw.isSealed()) {
      Map<String, Object> variant = object(wire);
      for (Class<?> permitted : raw.getPermittedSubclasses()) {
        if (!permitted.getSimpleName().equals(variant.get("tag"))) continue;
        return create(permitted, variant.containsKey("value") ? Map.of("value", variant.get("value")) : Map.of());
      }
      throw new IllegalStateException(raw + " に構成子がありません: " + variant.get("tag"));
    }
    return create(raw, object(object(wire).get("record")));
  }

  private Object create(Class<?> type, Map<String, Object> fields) throws ReflectiveOperationException {
    RecordComponent[] components = type.getRecordComponents();
    if (components.length != fields.size()) throw new IllegalStateException(type + " のフィールドが違います: " + fields.keySet());
    Object[] values = new Object[components.length];
    for (int i = 0; i < components.length; i += 1) values[i] = decode(components[i].getGenericType(), fields.get(components[i].getName()));
    return type.getConstructor(Arrays.stream(components).map(RecordComponent::getType).toArray(Class<?>[]::new)).newInstance(values);
  }

  private Object decodeGeneric(Class<?> raw, Type[] arguments, Object wire) throws ReflectiveOperationException {
    Map<String, Object> fields = object(wire);
    if (raw == ValueSet.class) return ValueSet.copyOf(decodeAll(arguments[0], fields.get("set")));
    if (raw == ValueList.class) return ValueList.copyOf(decodeAll(arguments[0], fields.get("list")));
    if (raw == ValueMap.class) {
      Map<Object, Object> entries = new LinkedHashMap<>();
      for (Object entry : array(fields.get("map"))) entries.put(decode(arguments[0], array(entry).get(0)), decode(arguments[1], array(entry).get(1)));
      return ValueMap.copyOf(entries);
    }
    return switch ((String) fields.get("tag")) {
      case "Some" -> Option.some(decode(arguments[0], fields.get("value")));
      case "None" -> Option.none();
      case "Ok" -> Result.ok(decode(arguments[0], fields.get("value")));
      case "Err" -> Result.err(decode(arguments[1], fields.get("value")));
      default -> throw new IllegalStateException("値ではありません: " + wire);
    };
  }

  private List<Object> decodeAll(Type type, Object wire) throws ReflectiveOperationException {
    List<Object> items = new ArrayList<>();
    for (Object item : array(wire)) items.add(decode(type, item));
    return items;
  }

  private Object encode(Object value) throws ReflectiveOperationException {
    if (value instanceof Long || value instanceof Boolean || value instanceof String) return value;
    if (value instanceof Bytes bytes) return Map.of("bytes", HexFormat.of().formatHex(bytes.toByteArray()));
    if (value instanceof ValueSet<?> set) return Map.of("set", encodeAll(set));
    if (value instanceof ValueList<?> items) return Map.of("list", encodeAll(items));
    if (value instanceof ValueMap<?, ?> map) {
      List<Object> entries = new ArrayList<>();
      for (var entry : map.asMap().entrySet()) entries.add(List.of(encode(entry.getKey()), encode(entry.getValue())));
      return Map.of("map", entries);
    }
    if (value instanceof Enum<?> constant) {
      Object members = enums.get(value.getClass().getName());
      if (members == null) return Map.of("tag", constant.name());
      String tag = (String) array(members).get(constant.ordinal());
      if (!canonical(tag).equals(canonical(constant.name()))) throw new IllegalStateException("列挙の順序が宣言と違います: " + constant);
      return Map.of("tag", tag);
    }
    Class<?> type = value.getClass();
    if (factory(type) != null) return encode(accessor(type).invoke(value));
    RecordComponent[] components = type.getRecordComponents();
    if (type.getEnclosingClass() != null) {
      String tag = type.getSimpleName();
      return components.length == 0 ? Map.of("tag", tag) : Map.of("tag", tag, "value", encode(components[0].getAccessor().invoke(value)));
    }
    Map<String, Object> fields = new LinkedHashMap<>();
    for (RecordComponent component : components) fields.put(component.getName(), encode(component.getAccessor().invoke(value)));
    return Map.of("record", fields);
  }

  private List<Object> encodeAll(Iterable<?> items) throws ReflectiveOperationException {
    List<Object> encoded = new ArrayList<>();
    for (Object item : items) encoded.add(encode(item));
    return encoded;
  }

  private static final ClassValue<Method[]> FACTORIES =
      new ClassValue<>() {
        @Override
        protected Method[] computeValue(Class<?> type) {
          return Arrays.stream(type.getDeclaredMethods())
              .filter(m -> m.getName().equals("of") && Modifier.isStatic(m.getModifiers()) && m.getReturnType() == type && m.getParameterCount() == 1)
              .toArray(Method[]::new);
        }
      };

  /** ID、文字列、URI、バイト列、期間の型だけが持つ、of メソッド。 */
  private static Method factory(Class<?> type) {
    Method[] found = FACTORIES.get(type);
    return found.length == 1 ? found[0] : null;
  }

  private static Method accessor(Class<?> type) {
    for (Method method : type.getMethods()) {
      if (List.of("value", "seconds", "reveal").contains(method.getName()) && method.getParameterCount() == 0) return method;
    }
    throw new IllegalStateException("値を取り出せません: " + type);
  }

  private static String canonical(String name) {
    return name.replace("_", "").toLowerCase(java.util.Locale.ROOT);
  }

  private static Map<String, Object> ok(Object value) {
    return Map.of("ok", value);
  }

  private static Map<String, Object> list(List<String> items) {
    return Map.of("list", items);
  }

  @SuppressWarnings("unchecked")
  static Map<String, Object> object(Object json) {
    return (Map<String, Object>) Objects.requireNonNull(json);
  }

  @SuppressWarnings("unchecked")
  static List<Object> array(Object json) {
    return (List<Object>) Objects.requireNonNull(json);
  }

  /** 差分テストの入力では作れない値の検査。失敗した検査の名前を返す。 */
  private static final class Checks {
    private final List<String> failures = new ArrayList<>();

    static List<String> failures() {
      Checks checks = new Checks();
      checks.nulls();
      checks.immutability();
      checks.equality();
      checks.limits();
      checks.settings();
      checks.secrets();
      return checks.failures;
    }

    private void check(String name, boolean holds) {
      if (!holds) failures.add(name);
    }

    private void rejects(String name, Class<? extends RuntimeException> expected, Runnable action) {
      try {
        action.run();
        failures.add(name);
      } catch (RuntimeException e) {
        if (!expected.isInstance(e)) failures.add(name + ": " + e);
      }
    }

    private void nulls() {
      Class<NullPointerException> npe = NullPointerException.class;
      AccountId account = AccountId.of("a1");
      List<AccountId> withNull = new ArrayList<>();
      withNull.add(null);
      Map<AccountId, Long> nullValue = new HashMap<>();
      nullValue.put(account, null);
      rejects("Option が null を拒否する", npe, () -> Option.some(null));
      rejects("Ok が null を拒否する", npe, () -> Result.ok(null));
      rejects("Err が null を拒否する", npe, () -> Result.err(null));
      rejects("ValueSet が null を拒否する", npe, () -> ValueSet.copyOf(withNull));
      rejects("ValueSet.of が null を拒否する", npe, () -> ValueSet.of(account, null));
      rejects("ValueList が null を拒否する", npe, () -> ValueList.copyOf(withNull));
      rejects("ValueMap が null の値を拒否する", npe, () -> ValueMap.copyOf(nullValue));
      rejects("ValueMap.put が null を拒否する", npe, () -> ValueMap.<AccountId, Long>ofEntries().put(account, null));
      rejects("ValueSet.map が null を拒否する", npe, () -> ValueSet.of(account).map(x -> null));
      rejects("レコードが null を拒否する", npe, () -> new Consent(account, null, ScopeToken.of("openid")));
      rejects("値の型が null を拒否する", IllegalArgumentException.class, () -> AccountId.of(null));
      // 設定の検査が使う URI の解釈だけは、正しく動かす
      Externs standard = new StandardExterns();
      Externs broken = (Externs) Proxy.newProxyInstance(Externs.class.getClassLoader(), new Class<?>[] {Externs.class}, (self, method, args) ->
          switch (method.getName()) {
            case "interpretUri" -> standard.interpretUri((RedirectUri) args[0]);
            case "interpretServerUri" -> standard.interpretServerUri((ServerUri) args[0]);
            default -> null;
          });
      rejects("外部関数の無い構築を拒否する", npe, () -> new SessionProvider(null, Config.forModelChecking()));
      rejects("設定の無い構築を拒否する", npe, () -> new SessionProvider(broken, null));
      SessionProvider provider = new SessionProvider(broken, Config.forModelChecking());
      rejects("関数が null の引数を拒否する", npe, () -> provider.hintMismatch(Option.some(account), null));
      rejects("外部関数が返した null を拒否する", npe, () -> provider.s256Challenge(CodeVerifier.of("a".repeat(43))));
    }

    private void immutability() {
      Class<UnsupportedOperationException> unsupported = UnsupportedOperationException.class;
      byte[] content = {1, 2};
      Bytes bytes = Bytes.of(content);
      content[0] = 9;
      bytes.toByteArray()[1] = 9;
      check("Bytes が配列を複製する", bytes.equals(Bytes.of((byte) 1, (byte) 2)));
      List<Long> items = new ArrayList<>(List.of(1L));
      Map<Long, Long> entries = new HashMap<>(Map.of(1L, 1L));
      ValueSet<Long> set = ValueSet.copyOf(items);
      ValueList<Long> list = ValueList.copyOf(items);
      ValueMap<Long, Long> map = ValueMap.copyOf(entries);
      items.add(2L);
      entries.put(2L, 2L);
      check("ValueSet が複製する", set.size() == 1);
      check("ValueList が複製する", list.asList().size() == 1);
      check("ValueMap が複製する", map.size() == 1);
      rejects("asSet を変更できない", unsupported, () -> set.asSet().add(3L));
      rejects("asList を変更できない", unsupported, () -> list.asList().add(3L));
      rejects("asMap を変更できない", unsupported, () -> map.asMap().put(3L, 3L));
      rejects("反復子で削除できない", unsupported, () -> {
        var iterator = set.iterator();
        iterator.next();
        iterator.remove();
      });
      check("操作が元の値を変えない", !set.union(ValueSet.of(2L)).equals(set) && !map.put(1L, 2L).equals(map) && set.size() == 1 && map.get(1L) == 1L);
    }

    private void equality() {
      AccountId account = AccountId.of("a1");
      Consent consent = new Consent(account, ClientId.of("c1"), ScopeToken.of("openid"));
      check("レコードを値で比較する", ValueSet.of(consent, new Consent(AccountId.of("a1"), ClientId.of("c1"), ScopeToken.of("openid"))).size() == 1);
      check("入れ子の集合を順序によらず比較する", ValueSet.of(ValueSet.of(1L, 2L)).equals(ValueSet.of(ValueSet.of(2L, 1L))));
      check("集合のハッシュが順序によらない", ValueSet.of(1L, 2L).hashCode() == ValueSet.of(2L, 1L).hashCode());
      check("Map を順序によらず比較する", ValueMap.ofEntries(Map.entry(1L, 1L), Map.entry(2L, 2L)).equals(ValueMap.ofEntries(Map.entry(2L, 2L), Map.entry(1L, 1L))));
      check("列を順序で区別する", !ValueList.of(1L, 2L).equals(ValueList.of(2L, 1L)) && ValueList.of(1L, 2L).equals(ValueList.of(1L, 2L)));
      check("バイト列を内容で比較する", Bytes.of((byte) 1).equals(Bytes.of((byte) 1)) && !Bytes.of((byte) 1).equals(Bytes.of((byte) 2)));
      check("バイト列のハッシュが内容で決まる", ValueSet.of(Bytes.of((byte) 1), Bytes.of((byte) 1)).size() == 1);
      check("文字列を区切りで分ける", ValueList.split("a..b.", ".", x -> x).equals(ValueList.of("a", "", "b", "")));
      check("空の文字列を空の列に分ける", ValueList.split("", ".", x -> x).equals(ValueList.<String>of()));
    }

    private void limits() {
      long max = (1L << 53) - 1;
      check("安全な整数の上限まで足せる", Ints.add(max - 1, 1) == max && Ints.sub(1 - max, 1) == -max);
      rejects("上限を超える加算を拒否する", ArithmeticException.class, () -> Ints.add(max, 1));
      rejects("下限を超える減算を拒否する", ArithmeticException.class, () -> Ints.sub(-max, 1));
      rejects("long の範囲を超える加算を拒否する", ArithmeticException.class, () -> Ints.add(Long.MAX_VALUE, 1));
      rejects("重複したキーを拒否する", IllegalArgumentException.class, () -> ValueMap.ofEntries(Map.entry(1L, 1L), Map.entry(1L, 2L)));
      rejects("存在しないキーを拒否する", NoSuchElementException.class, () -> ValueMap.ofEntries(Map.entry(1L, 1L)).get(2L));
      String longUri = "https://a/" + "%20a".repeat(200_000);
      check("長い URI を照合できる", RedirectUri.parse(longUri) instanceof Result.Ok<?, ?>);
      check("長い URI を解釈できる", StandardFunctions.parseUri(longUri) instanceof Result.Ok<?, ?>);

      Class<IllegalArgumentException> illegal = IllegalArgumentException.class;
      SessionProvider provider = new SessionProvider(new StandardExterns(), Config.forModelChecking());
      SessionState state = SessionService.emptyState(new OpSettings(PkceRequirement.ALL_CLIENTS));
      check("状態の時刻に、安全な整数の上限を受け入れる", state.withClock(max).clock() == max);
      for (long unsafe : new long[] {max + 1, -max - 1, Long.MAX_VALUE, Long.MIN_VALUE}) {
        rejects("関数が範囲外の整数の引数を拒否する", illegal, () -> provider.expiredAuth(AccountId.of("a1"), ValueMap.ofEntries(), Option.none(), unsafe));
        rejects("レコードが範囲外の整数を拒否する", illegal, () -> state.withClock(unsafe));
        rejects("Option が範囲外の整数を拒否する", illegal, () -> Option.some(unsafe));
        rejects("Ok が範囲外の整数を拒否する", illegal, () -> Result.ok(unsafe));
        rejects("ValueSet が範囲外の整数を拒否する", illegal, () -> ValueSet.of(unsafe));
        rejects("ValueList が範囲外の整数を拒否する", illegal, () -> ValueList.of(unsafe));
        rejects("ValueMap が範囲外の整数を拒否する", illegal, () -> ValueMap.ofEntries(Map.entry(1L, unsafe)));
        rejects("ValueMap.put が範囲外の整数を拒否する", illegal, () -> ValueMap.<Long, Long>ofEntries().put(1L, unsafe));
      }
    }

    private void startsWith(String name, String expected, Config config) {
      String message = "起動した";
      try {
        new SessionProvider(new StandardExterns(), config);
      } catch (IllegalArgumentException e) {
        message = e.getMessage();
      }
      check(name + ": " + message, message.equals(expected));
    }

    private void settings() {
      Config valid = Config.forModelChecking();
      String lifetime = "設定 codeLifetime が条件に反しています";
      for (long seconds : new long[] {1, 600}) startsWith("有効期間 " + seconds, "起動した", StandardScenarios.withLifetime(Duration.of(seconds)));
      for (long seconds : new long[] {0, 601, 86400}) startsWith("有効期間 " + seconds, lifetime, StandardScenarios.withLifetime(Duration.of(seconds)));
      String tokenLifetime = "設定 accessTokenLifetime が条件に反しています";
      Duration minute = Duration.of(60);
      for (long seconds : new long[] {1, 3600}) startsWith("アクセストークンの有効期間 " + seconds, "起動した", StandardScenarios.withLifetimes(minute, Duration.of(seconds)));
      for (long seconds : new long[] {0, 3601}) startsWith("アクセストークンの有効期間 " + seconds, tokenLifetime, StandardScenarios.withLifetimes(minute, Duration.of(seconds)));
      String clients = "設定 registeredClients が条件に反しています";
      startsWith("適合するクライアント", "起動した", withClient(valid, "https://other.example/callback"));
      startsWith("フラグメントを持つ redirect_uri", clients, withClient(valid, "https://other.example/callback#x"));
      startsWith("http の redirect_uri", clients, withClient(valid, "http://other.example/callback"));
      for (String issuer : new String[] {"http://op.example", "https://op.example?a=1", "https://op.example#a"})
        startsWith("発行者 " + issuer, "設定 issuer が条件に反しています", new Config(valid.codeLifetime(), valid.accessTokenLifetime(), ServerUri.of(issuer), valid.idTokenLifetime(), valid.registeredClients(), valid.endpoints()));
    }

    private static Config withClient(Config config, String uri) {
      ClientRegistration registered = config.registeredClients().get(ClientId.of("c1"));
      return new Config(
        config.codeLifetime(), config.accessTokenLifetime(), config.issuer(), config.idTokenLifetime(),
        config.registeredClients().put(ClientId.of("added"), registered.withRedirectUris(ValueSet.of(RedirectUri.of(uri)))), config.endpoints());
    }

    private void secrets() {
      String text = "secret-of-client-1-abcdefghijklmnopqrstuvwx";
      ClientSecret secret = ClientSecret.of(text);
      ClientCredentials credentials = new ClientCredentials.BasicCredentials(secret);
      check("値を取り出せる", secret.reveal().equals(text));
      for (Object shown : List.of(secret, credentials, Config.forModelChecking(), Option.some(secret), ValueMap.ofEntries(Map.entry(1L, secret)))) {
        check("文字列に値を出さない: " + shown.getClass(), !shown.toString().contains("secret-of"));
      }
      check("不正な値を例外に出さない", ClientSecret.parse("秘密の値") instanceof Result.Err<?, ?>(var error) && !error.toString().contains("秘密の値"));
      check("record ではない", !ClientSecret.class.isRecord());
      check("直列化できない", !(((Object) secret) instanceof Serializable) && !(((Object) credentials) instanceof Serializable));
      check("同じ値と一致する", secret.equals(ClientSecret.of(text)) && credentials.equals(new ClientCredentials.BasicCredentials(ClientSecret.of(text))));
      for (String different : List.of(text.replace("-1-", "-2-"), "S" + text.substring(1), text.substring(0, 42) + "y", "s".repeat(43))) {
        check("異なる値と一致しない: " + different, !secret.equals(ClientSecret.of(different)));
      }
      for (String malformed : List.of(text.substring(1), "s".repeat(257), "")) check("長さの違う値を拒否する: " + malformed.length(), ClientSecret.parse(malformed) instanceof Result.Err);
      check("null と一致しない", !secret.equals(null));
      check("値を持たない構成子と比較できる", !credentials.equals(new ClientCredentials.NoCredentials()) && !new ClientCredentials.NoCredentials().equals(credentials));
      check("ハッシュが値によらない", secret.hashCode() == ClientSecret.of("s".repeat(43)).hashCode());
    }
  }

  /** 値を Map、List、String、Long、Boolean、null で表す、小さな JSON の読み書き。 */
  static final class Json {
    private final String text;
    private int position = 0;

    private Json(String text) {
      this.text = text;
    }

    static Object parse(String text) {
      Json json = new Json(text);
      Object value = json.value();
      json.skipSpaces();
      if (json.position != text.length()) throw json.unexpected();
      return value;
    }

    static String write(Object value) {
      StringBuilder out = new StringBuilder();
      write(value, out);
      return out.toString();
    }

    private static void write(Object value, StringBuilder out) {
      switch (value) {
        case String s -> quote(s, out);
        case Map<?, ?> map -> {
          String separator = "{";
          for (var entry : map.entrySet()) {
            out.append(separator);
            quote((String) entry.getKey(), out);
            out.append(':');
            write(entry.getValue(), out);
            separator = ",";
          }
          out.append(map.isEmpty() ? "{}" : "}");
        }
        case List<?> list -> {
          out.append('[');
          for (int i = 0; i < list.size(); i += 1) {
            if (i > 0) out.append(',');
            write(list.get(i), out);
          }
          out.append(']');
        }
        default -> out.append(value);
      }
    }

    private static void quote(String s, StringBuilder out) {
      out.append('"');
      for (char c : s.toCharArray()) {
        if (c == '"' || c == '\\') out.append('\\').append(c);
        else if (c < 0x20 || Character.isSurrogate(c)) out.append(String.format("\\u%04x", (int) c));
        else out.append(c);
      }
      out.append('"');
    }

    private Object value() {
      skipSpaces();
      char c = text.charAt(position);
      if (c == '{') return members();
      if (c == '[') return items();
      if (c == '"') return string();
      if (literal("true")) return true;
      if (literal("false")) return false;
      if (literal("null")) return null;
      int start = position;
      while (position < text.length() && "-0123456789".indexOf(text.charAt(position)) >= 0) position += 1;
      if (start == position) throw unexpected();
      return Long.valueOf(text.substring(start, position));
    }

    private Map<String, Object> members() {
      Map<String, Object> found = new LinkedHashMap<>();
      position += 1;
      if (take('}')) return found;
      do {
        skipSpaces();
        String key = string();
        expect(':');
        found.put(key, value());
      } while (take(','));
      expect('}');
      return found;
    }

    private List<Object> items() {
      List<Object> found = new ArrayList<>();
      position += 1;
      if (take(']')) return found;
      do found.add(value());
      while (take(','));
      expect(']');
      return found;
    }

    private String string() {
      if (text.charAt(position) != '"') throw unexpected();
      StringBuilder out = new StringBuilder();
      for (position += 1; text.charAt(position) != '"'; position += 1) {
        char c = text.charAt(position);
        if (c != '\\') {
          out.append(c);
          continue;
        }
        position += 1;
        switch (text.charAt(position)) {
          case 'n' -> out.append('\n');
          case 't' -> out.append('\t');
          case 'r' -> out.append('\r');
          case 'b' -> out.append('\b');
          case 'f' -> out.append('\f');
          case 'u' -> {
            out.append((char) Integer.parseInt(text.substring(position + 1, position + 5), 16));
            position += 4;
          }
          default -> out.append(text.charAt(position));
        }
      }
      position += 1;
      return out.toString();
    }

    private boolean literal(String word) {
      if (!text.startsWith(word, position)) return false;
      position += word.length();
      return true;
    }

    private boolean take(char c) {
      skipSpaces();
      if (position >= text.length() || text.charAt(position) != c) return false;
      position += 1;
      return true;
    }

    private void expect(char c) {
      if (!take(c)) throw unexpected();
    }

    private void skipSpaces() {
      while (position < text.length() && Character.isWhitespace(text.charAt(position))) position += 1;
    }

    private IllegalStateException unexpected() {
      return new IllegalStateException("JSON を読めません: " + position + " 文字目");
    }
  }
}
