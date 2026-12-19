// g++ -O2 waves.cpp -o waves && ./waves > waves.json
// Axisymmetric damped wave equation. One row per 1/40 second.
// Store radial slopes as signed bytes for refracted highlights.
#include <array>
#include <cmath>
#include <iostream>
#include <algorithm>
int main(){
    std::array<double,100> past{}, now{}, next{};
    for(int i=0;i<100;i++) past[i]=now[i]=-exp(-i*i/12.);
    std::cout<<"[";
    for(int frame=0;frame<60;frame++){
        std::cout<<(frame?",[":"[");
        for(int i=1;i<=72;i++)
            std::cout<<(i>1?",":"")<<std::clamp(int(800*(now[i+1]-now[i-1])),-127,127);
        std::cout<<"]";
        for(int step=0;step<2;step++){
            for(int i=0;i<99;i++){
                double lap=i?now[i+1]-2*now[i]+now[i-1]+(now[i+1]-now[i-1])/(2*i):4*(now[1]-now[0]);
                next[i]=now[i]+.992*(now[i]-past[i])+.25*lap;
            }
            past=now; now=next;
        }
    }
    std::cout<<"]\n";
}
