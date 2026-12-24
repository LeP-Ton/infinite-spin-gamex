import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers

struct Point: Codable {
    let x: Double
    let y: Double
}
struct Bounds {
    let left: Int
    let top: Int
    let right: Int
    let bottom: Int
    let center: Double
    var width: Int { right - left + 1 }
    var height: Int { bottom - top + 1 }
}
struct Layout: Decodable {
    let files: [String: String]
    let hands: [String: [[Double]]]
}
enum PipelineError: Error { case missing(String), invalidCell, encode(String) }

func read(_ url: URL) throws -> CGImage {
    guard let source = CGImageSourceCreateWithURL(url as CFURL, nil),
          let image = CGImageSourceCreateImageAtIndex(source, 0, nil) else {
        throw PipelineError.missing(url.path)
    }
    return image
}
func context(_ width: Int, _ height: Int, pixels: UnsafeMutableRawPointer? = nil) -> CGContext {
    CGContext(data: pixels, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * 4,
              space: CGColorSpace(name: CGColorSpace.sRGB)!,
              bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue | CGBitmapInfo.byteOrder32Big.rawValue)!
}
func write(_ image: CGImage, _ url: URL, _ jpeg: Bool = false) throws {
    guard let output = CGImageDestinationCreateWithURL(url as CFURL,
        (jpeg ? UTType.jpeg.identifier : UTType.png.identifier) as CFString, 1, nil) else {
        throw PipelineError.encode(url.path)
    }
    CGImageDestinationAddImage(output,image,jpeg ? [kCGImageDestinationLossyCompressionQuality: 0.9] as CFDictionary : nil)
    guard CGImageDestinationFinalize(output) else { throw PipelineError.encode(url.path) }
}
// 使用近似洋红的纯色幕抠图，保留紫色衣物和头发的暗部。
func strip(_ image: CGImage) -> (CGImage, Bounds)? {
    let width = image.width
    let height = image.height
    var pixels = [UInt8](repeating:0,count: width * height * 4)
    pixels.withUnsafeMutableBytes { raw in
        context(width,height,pixels:raw.baseAddress).draw(image,in:CGRect(x:0,y:0,width:width,height:height))
    }
    var left = width, top = height, right = -1, bottom = -1
    for y in 0..<height {
        for x in 0..<width {
            let i = (y * width + x) * 4
            let r = Int(pixels[i]), g = Int(pixels[i+1]), b = Int(pixels[i+2])
            if r > 155 && b > 150 && min(r,b) - g > 94 && abs(r-b) < 86 && g < 94 {
                pixels[i] = 0; pixels[i+1] = 0; pixels[i+2] = 0; pixels[i+3] = 0
            } else {
                left = min(x,left); right = max(x,right); top = min(y,top); bottom = max(y,bottom)
            }
        }
    }
    guard right > left && bottom > top else { return nil }
    var sum = 0.0, count = 0.0
    let footLine = bottom - max(6,(bottom-top)/14)
    for y in footLine...bottom {
        for x in left...right where pixels[(y * width + x) * 4 + 3] > 128 {
            sum += Double(x)
            count += 1
        }
    }
    for y in 1..<(height-1) {
        for x in 1..<(width-1) {
            let i = (y * width + x) * 4
            if pixels[i+3] == 0 { continue }
            let neighborAlpha = [i-4,i+4,i-width*4,i+width*4].map { pixels[$0+3] }.min() ?? 255
            if neighborAlpha == 0 {
                let g = Int(pixels[i+1])
                let cap = max(g+84,110)
                if pixels[i] > g + 38 && pixels[i+2] > g + 38 {
                    pixels[i] = UInt8(min(Int(pixels[i]),cap))
                    pixels[i+2] = UInt8(min(Int(pixels[i+2]),cap))
                }
            }
        }
    }
    let output = pixels.withUnsafeMutableBytes { raw in context(width,height,pixels:raw.baseAddress).makeImage()! }
    return (output,Bounds(left:left,top:top,right:right,bottom:bottom,center: count > 0 ? sum/count : Double(left+right)/2))
}
func cell(_ image:CGImage, _ index:Int, columns:Int, rows:Int) -> (CGImage, Int, Int) {
    let column = index % columns, row = index / columns
    let x = image.width * column / columns, y = image.height * row / rows
    let w = image.width * (column+1) / columns - x, h = image.height * (row+1) / rows - y
    return (image.cropping(to:CGRect(x:x,y:y,width:w,height:h))!,x,y)
}
let arguments = CommandLine.arguments
guard arguments.count == 4 else {
    print("用法：swift scripts/prepare-art.swift 生成素材目录 scripts/art-layout.json public/art")
    exit(1)
}
let source = URL(fileURLWithPath:arguments[1]), layoutURL = URL(fileURLWithPath:arguments[2])
let output = URL(fileURLWithPath:arguments[3])
let layout = try JSONDecoder().decode(Layout.self,from: Data(contentsOf:layoutURL))
let heroes = ["lin","su","fang","qi","bai","ye"]
try FileManager.default.createDirectory(at:output,withIntermediateDirectories:true)
var anchors = [String:[[Point]]]()
for name in ["hero","campus","club","stadium"] {
    guard let file = layout.files[name] else { continue }
    let sprite = try read(source.appendingPathComponent(file))
    let w = min(sprite.width,1728), h = w * sprite.height / sprite.width
    let canvas = context(w,h)
    canvas.interpolationQuality = .high
    canvas.draw(sprite,in:CGRect(x:0,y:0,width:w,height:h))
    try write(canvas.makeImage()!,output.appendingPathComponent(name+".jpg"),true)
}
for name in heroes {
    guard let file = layout.files[name], let hands = layout.hands[name] else { continue }
    let sheet = try read(source.appendingPathComponent(file))
    let converted = try (0..<6).map { index -> (CGImage,Bounds,Int,Int) in
        var (frame,x,y) = cell(sheet,index,columns:3,rows:2)
        // 林燃的胜利帧举拳越过网格线，按原图的实际分界切开两帧。
        if name == "lin" && (index == 2 || index == 5) {
            let boundary = Int(Double(sheet.height)*248/512)
            y = index == 2 ? 0 : boundary
            let h = index == 2 ? boundary : sheet.height-boundary
            frame = sheet.cropping(to:CGRect(x:x,y:y,width:frame.width,height:h))!
        }
        guard let (bitmap,box) = strip(frame) else { throw PipelineError.invalidCell }
        return (bitmap,box,x,y)
    }
    let scale = min(367.0 / Double(converted.map {$0.1.height}.max()!),
                    357.0 / Double(converted.map {$0.1.width}.max()!))
    var poses = [[Point]]()
    for (i,(frame,box,ox,oy)) in converted.enumerated() {
        let canvas = context(384,416)
        canvas.interpolationQuality = .high
        let footCenter = 192 - box.center * scale
        let px = min(381-Double(box.right)*scale,max(3-Double(box.left)*scale,footCenter))
        let py = 403 - Double(box.bottom) * scale
        canvas.draw(frame,in:CGRect(x:px,y:416-py-Double(frame.height)*scale,width:Double(frame.width)*scale,height:Double(frame.height)*scale))
        let cleaned = canvas.makeImage()!
        try write(cleaned,output.appendingPathComponent(name+"-"+String(i)+".png"))
        let points = hands[i]
        var joints: [Point] = []
        for j in stride(from:0,to:points.count,by:2) {
            let imageX = points[j] * Double(sheet.width) / 768
            let imageY = points[j+1] * Double(sheet.height) / 512
            joints.append(Point(x:px+(imageX-Double(ox))*scale,y:py+(imageY-Double(oy))*scale))
        }
        poses.append(joints)
        if i == 0 {
            let size = min(190,max(128,Int(Double(box.height) * scale * 0.53)))
            let x = min(384-size,max(0,Int(px + (Double(box.left+box.right)/2)*scale)-size/2))
            let y = min(416-size,max(0,Int(py+Double(box.top)*scale)-7))
            let portrait = cleaned.cropping(to:CGRect(x:x,y:y,width:size,height:size))!
            try write(portrait,output.appendingPathComponent(name+"-portrait.png"))
        }
    }
    anchors[name] = poses
}
if let file = layout.files["gear"] {
    let sheet = try read(source.appendingPathComponent(file))
    for index in 0..<12 {
        let (frame,_,_) = cell(sheet,index,columns:4,rows:3)
        guard let (cleaned,box) = strip(frame) else { throw PipelineError.invalidCell }
        let crop = cleaned.cropping(to:CGRect(x:box.left,y:box.top,width:box.width,height:box.height))!
        let ratio = 204.0 / Double(max(box.width,box.height))
        let w = Double(box.width) * ratio, h = Double(box.height) * ratio
        let canvas = context(224,224)
        canvas.interpolationQuality = .high
        canvas.draw(crop,in:CGRect(x:(224-w)/2,y:(224-h)/2,width:w,height:h))
        try write(canvas.makeImage()!,output.appendingPathComponent("gear-"+String(index)+".png"))
    }
}
if let file = layout.files["fx"] {
    let sheet = try read(source.appendingPathComponent(file))
    for (index,name) in heroes.enumerated() {
        let (frame,_,_) = cell(sheet,index,columns:3,rows:2)
        try write(frame,output.appendingPathComponent("fx-"+name+".jpg"),true)
    }
}
if let file = layout.files["skills"] {
    let sheet = try read(source.appendingPathComponent(file))
    let canvas = context(512,512)
    canvas.interpolationQuality = .high
    canvas.draw(sheet,in:CGRect(x:0,y:0,width:512,height:512))
    try write(canvas.makeImage()!,output.appendingPathComponent("skills.png"))
}
let encoder = JSONEncoder()
encoder.outputFormatting = [.sortedKeys]
try encoder.encode(anchors).write(to:output.appendingPathComponent("anchors.json"))
