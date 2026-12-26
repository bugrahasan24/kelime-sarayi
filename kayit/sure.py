# harf sürelerini de veren model
import onnx
from onnx import helper,TensorProto
m=onnx.load('kokoro.onnx');m.graph.output.append(helper.make_tensor_value_info('/encoder/Clip_output_0',TensorProto.FLOAT,None));onnx.save(m,'sure.onnx')
