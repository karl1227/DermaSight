const fs = require('fs');
const path = require('path');

const packageDir = path.join(
  __dirname,
  '..',
  'node_modules',
  'react-native-fast-tflite',
);

if (!fs.existsSync(packageDir)) process.exit(0);

function read(relative) {
  return fs.readFileSync(path.join(packageDir, relative), 'utf8');
}

function write(relative, contents) {
  fs.writeFileSync(path.join(packageDir, relative), contents);
}

let contents = read('cpp/HybridTfliteModule.hpp').replace(/`r`n/g, '\n');
contents = contents.replace(
  /^[ \t]*std::shared_ptr<HybridTfliteModelSpec>[ \t]*\r?\n[ \t]*createModelFromFile\([\s\S]*?;\r?\n/gm,
  '',
);
const moduleDeclaration =
  '  std::shared_ptr<HybridTfliteModelSpec>\n' +
  '  createModelFromFile(const std::string& path,\n' +
  '                      const std::vector<TensorflowModelDelegate>& delegates) override;\n';
if (!contents.includes('createModelFromFile')) {
  contents = contents.replace(
    '              const std::vector<TensorflowModelDelegate>& delegates) override;\n',
    '              const std::vector<TensorflowModelDelegate>& delegates) override;\n' +
      moduleDeclaration,
  );
}
write('cpp/HybridTfliteModule.hpp', contents);

contents = read('cpp/HybridTfliteModule.cpp').replace(/`r`n/g, '\n');
if (!contents.includes('HybridTfliteModule::createModelFromFile(')) {
  const implementation =
    '\nstd::shared_ptr<HybridTfliteModelSpec>\n' +
    'HybridTfliteModule::createModelFromFile(\n' +
    '    const std::string& path,\n' +
    '    const std::vector<TensorflowModelDelegate>& delegates) {\n' +
    '  TfLiteModel* model = TfLiteModelCreateFromFile(path.c_str());\n' +
    '  if (model == nullptr) {\n' +
    '    throw std::runtime_error("Failed to create TFLite model from file: " + path);\n' +
    '  }\n' +
    '  TfLiteInterpreterOptions* options = TfLiteInterpreterOptionsCreate();\n' +
    '  for (const TensorflowModelDelegate& delegateType : delegates) {\n' +
    '    TfLiteDelegate* delegate = getDelegate(delegateType);\n' +
    '    TfLiteInterpreterOptionsAddDelegate(options, delegate);\n' +
    '  }\n' +
    '  TfLiteInterpreter* interpreter = TfLiteInterpreterCreate(model, options);\n' +
    '  TfLiteInterpreterOptionsDelete(options);\n' +
    '  TfLiteModelDelete(model);\n' +
    '  if (interpreter == nullptr) {\n' +
    '    throw std::runtime_error("Failed to create TFLite interpreter from file.");\n' +
    '  }\n' +
    '  return std::make_shared<HybridTfliteModel>(interpreter, nullptr, delegates);\n' +
    '}\n';
  contents = contents.replace(
    '\n} // namespace margelo::nitro::tflite\n',
    implementation + '\n} // namespace margelo::nitro::tflite\n',
  );
}
write('cpp/HybridTfliteModule.cpp', contents);

contents = read(
  'nitrogen/generated/shared/c++/HybridTfliteModuleSpec.hpp',
).replace(/`r`n/g, '\n');
contents = contents.replace(
  /^[ \t]*virtual std::shared_ptr<HybridTfliteModelSpec> createModelFromFile\([^\n]*\r?\n/gm,
  '',
);
contents = contents.replace(
  '      virtual std::shared_ptr<HybridTfliteModelSpec> createModel(const std::shared_ptr<ArrayBuffer>& modelData, const std::vector<TensorflowModelDelegate>& delegates) = 0;\n',
  '      virtual std::shared_ptr<HybridTfliteModelSpec> createModel(const std::shared_ptr<ArrayBuffer>& modelData, const std::vector<TensorflowModelDelegate>& delegates) = 0;\n' +
    '      virtual std::shared_ptr<HybridTfliteModelSpec> createModelFromFile(const std::string& path, const std::vector<TensorflowModelDelegate>& delegates) = 0;\n',
);
write('nitrogen/generated/shared/c++/HybridTfliteModuleSpec.hpp', contents);

contents = read(
  'nitrogen/generated/shared/c++/HybridTfliteModuleSpec.cpp',
).replace(/`r`n/g, '\n');
if (!contents.includes('"createModelFromFile"')) {
  contents = contents.replace(
    '      prototype.registerHybridMethod("createModel", &HybridTfliteModuleSpec::createModel);\n',
    '      prototype.registerHybridMethod("createModel", &HybridTfliteModuleSpec::createModel);\n' +
      '      prototype.registerHybridMethod("createModelFromFile", &HybridTfliteModuleSpec::createModelFromFile);\n',
  );
}
write('nitrogen/generated/shared/c++/HybridTfliteModuleSpec.cpp', contents);

for (const relative of [
  'src/loadTensorflowModel.ts',
  'lib/commonjs/loadTensorflowModel.js',
  'lib/module/loadTensorflowModel.js',
]) {
  contents = read(relative);
  if (!contents.includes("uri.startsWith('file://')")) {
    const line = relative.endsWith('.ts')
      ? '  const data = await assetLoader.loadAsset(uri)\n'
      : '  const data = await assetLoader.loadAsset(uri);\n';
    const direct = relative.endsWith('.ts')
      ? "  if (uri.startsWith('file://')) {\n    return tfliteModule.createModelFromFile(uri.slice(7), delegates)\n  }\n"
      : "  if (uri.startsWith('file://')) {\n    return tfliteModule.createModelFromFile(uri.slice(7), delegates);\n  }\n";
    if (!contents.includes(line)) {
      throw new Error(`Unable to patch file-based TFLite loading in ${relative}.`);
    }
    contents = contents.replace(line, direct + line);
  }
  write(relative, contents);
}
