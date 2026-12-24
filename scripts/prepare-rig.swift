import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

// 按原图像素去色，保留头发与服装的软边。游戏在同一图集上取样各部位。
let args = CommandLine.arguments
let input = URL(fileURLWithPath:args[1])
let destination = URL(fileURLWithPath:args[2])
let mode = args[3]
let source = CGImageSourceCreateWithURL(input as CFURL,nil)!
let image = CGImageSourceCreateImageAtIndex(source,0,nil)!
let w = image.width, h = image.height
let ctx = CGContext(data:nil,width:w,height:h,bitsPerComponent:8,bytesPerRow:w*4,
    space:CGColorSpace(name:CGColorSpace.sRGB)!,
    bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue | CGBitmapInfo.byteOrder32Big.rawValue)!
ctx.draw(image,in:CGRect(x:0,y:0,width:w,height:h))
let pixels = ctx.data!.assumingMemoryBound(to:UInt8.self)
for i in stride(from:0,to:w*h*4,by:4) {
    let r = Double(pixels[i]), g = Double(pixels[i+1]), b = Double(pixels[i+2])
    let key = mode == "pink" ? min(r,b)-g : g-max(r,b)
    let alpha = max(0.0,min(1.0,1.0-(key-15.0)/199))
    if alpha < 0.09 {
        pixels[i] = 0
        pixels[i+1] = 0
        pixels[i+2] = 0
        pixels[i+3] = 0
    } else if key > 12 {
        if mode == "pink" {
            pixels[i] = UInt8(min(255*alpha,r-max(0,min(r,b)-g-10)))
            pixels[i+2] = UInt8(min(255*alpha,b-max(0,min(r,b)-g-10)))
        } else {
            pixels[i+1] = UInt8(min(255*alpha,max(r,b)+8))
        }
        pixels[i+3] = UInt8(alpha*255)
    }
}
let writer = CGImageDestinationCreateWithURL(destination as CFURL,UTType.png.identifier as CFString,1,nil)!
CGImageDestinationAddImage(writer,ctx.makeImage()!,nil)
if !CGImageDestinationFinalize(writer) { exit(1) }
print(destination.lastPathComponent,w,h)
