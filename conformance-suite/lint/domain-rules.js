const isBrandValue = (node) => {
  for (let child = node; child.parent; child = child.parent) {
    const { parent } = child;
    if (parent.type !== "TSTypeParameterInstantiation" || parent.params[0].start !== child.start) continue;
    if (parent.parent?.type === "TSTypeReference" && parent.parent.typeName.name === "Brand") return true;
  }
  return false;
};

const noPrimitiveTypes = {
  create(context) {
    const check = (node) => {
      if (isBrandValue(node)) return;
      context.report({ node, message: "domain の型にプリミティブ型を直接書かず、Brand 型を使ってください。" });
    };
    return { TSStringKeyword: check, TSNumberKeyword: check, TSBooleanKeyword: check };
  },
};

export default { meta: { name: "saniwa-domain" }, rules: { "no-primitive-types": noPrimitiveTypes } };
